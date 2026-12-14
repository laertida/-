// Worker: recibe los puntos por WebSocket, los dibuja en vivo y, al recibir
// "start", hace la cronofotografía: cuenta regresiva y luego apila un
// fotograma cada 1/fps segundos durante `time` segundos, todos con la misma
// opacidad. En paralelo codifica un MP4 (WebCodecs + Mediabunny). Todo ocurre fuera del hilo principal, sobre un OffscreenCanvas.
import {
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
  getFirstEncodableVideoCodec,
} from "mediabunny";
import type {
  CapturePhase,
  ColorKey,
  KeypointName,
  MainToWorker,
  Person,
  RenderConfig,
  WebSocketPayload,
  WorkerToMain,
} from "@workers/pose.types";

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<MainToWorker>) => void) | null;
  postMessage: (message: WorkerToMain) => void;
};

const RECONNECT_MS = 2000;
// Si no llegan datos en este tiempo, se deja de dibujar el último esqueleto.
const STALE_MS = 1000;
const COUNTDOWN_MS = 3000;
// Resolución fija de la composición (y del PNG exportado), 16:9. Es
// independiente del tamaño de pantalla, así rotar o redimensionar no la borra.
const ACC_W = 1280;
const ACC_H = 720;
// El MP4 siempre sale a 30 fps (redes sociales rechazan o recomprimen mal los
// videos de pocos fps): cada fotograma capturado se repite las veces que haga
// falta. Al final se mantiene la composición terminada unos segundos.
const VIDEO_FPS = 30;
const VIDEO_HOLD_S = 2;

// Segmentos: [parte con color, punto origen, punto destino].
const SEGMENTS: Array<[ColorKey, KeypointName, KeypointName]> = [
  ["eyes", "left_eye", "right_eye"],
  ["eyes", "left_eye", "left_ear"],
  ["eyes", "right_eye", "right_ear"],
  ["trunk", "left_shoulder", "right_shoulder"],
  ["trunk", "left_hip", "right_hip"],
  ["trunk", "left_shoulder", "left_hip"],
  ["trunk", "right_shoulder", "right_hip"],
  ["rightBicep", "right_shoulder", "right_elbow"],
  ["rightForearm", "right_elbow", "right_wrist"],
  ["rightThigh", "right_hip", "right_knee"],
  ["rightShin", "right_knee", "right_ankle"],
  ["leftBicep", "left_shoulder", "left_elbow"],
  ["leftForearm", "left_elbow", "left_wrist"],
  ["leftThigh", "left_hip", "left_knee"],
  ["leftShin", "left_knee", "left_ankle"],
];

type Ctx2D = OffscreenCanvasRenderingContext2D;

let canvas: OffscreenCanvas | null = null;
let g: Ctx2D | null = null;
let config: RenderConfig | null = null;
let dpr = 1;
let cssWidth = 1; // ancho CSS del canvas visible

let people: Person[] = [];
let lastDataAt = 0;

// Composición acumulada.
let acc: OffscreenCanvas | null = null;
let accCtx: Ctx2D | null = null;

let phase: CapturePhase = "idle";
let phaseStart = 0;
let captureStart = 0;
let frame = 0;
let total = 0;
let captureFps = 10; // fps congelado al empezar la captura
let interval = 100;
// Trazos de la captura en coordenadas de la composición, para generar el SVG.
let svgLines: string[] = [];
// Última detección válida vista durante la captura: el cuadro final se dibuja
// con ella aunque en el último fotograma no hayan llegado datos frescos.
let lastSeen: Person[] = [];
let captureEpoch = 0; // Date.now() (ms Unix) al empezar la captura
let loopTimer: ReturnType<typeof setTimeout> | undefined;

// Video. `session` invalida trabajos asíncronos de capturas canceladas.
let session = 0;
let videoOutput: Output | null = null;
let videoSource: CanvasSource | null = null;
let videoTarget: BufferTarget | null = null;
let videoPending: Promise<void>[] = [];
let videoFailed = false;

scope.onmessage = (event) => {
  const msg = event.data;
  switch (msg.type) {
    case "init":
      canvas = msg.canvas;
      g = canvas.getContext("2d");
      config = msg.config;
      acc = new OffscreenCanvas(ACC_W, ACC_H);
      accCtx = acc.getContext("2d");
      resize(msg.width, msg.height, msg.dpr);
      connect(msg.url);
      tick();
      break;
    case "resize":
      resize(msg.width, msg.height, msg.dpr);
      break;
    case "config":
      config = msg.config;
      break;
    case "start":
      if (phase === "idle") {
        session++;
        void prepareVideo(session); // durante los 3 s de cuenta regresiva
        setPhase("countdown");
        wake();
      }
      break;
    case "cancel":
      session++;
      svgLines = [];
      void discardVideo();
      setPhase("idle");
      wake();
      break;
  }
};

function setPhase(next: CapturePhase) {
  phase = next;
  phaseStart = performance.now();
  scope.postMessage({ type: "phase", phase });
}

// Reprograma el bucle de inmediato (si no, esperaría hasta 1/fps segundos).
function wake() {
  clearTimeout(loopTimer);
  tick();
}

function resize(width: number, height: number, ratio: number) {
  if (!canvas) return;
  dpr = ratio;
  cssWidth = Math.max(1, width);
  // Cambiar width/height borra el canvas visible: se vuelve a pintar ya.
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  if (phase === "capturing" || phase === "done") blit();
}

function connect(url: string) {
  const socket = new WebSocket(url);

  socket.onmessage = (event: MessageEvent<string>) => {
    try {
      const data = JSON.parse(event.data) as WebSocketPayload;
      people = Array.isArray(data.people) ? data.people : [];
      lastDataAt = performance.now();
    } catch {
      // Paquete mal formado: se ignora.
    }
  };

  socket.onclose = () => {
    people = [];
    setTimeout(() => connect(url), RECONNECT_MS);
  };

  // onerror siempre va seguido de onclose, que se encarga de reintentar.
  socket.onerror = () => socket.close();
}

// El hilo principal detiene todo con worker.terminate().
function tick() {
  const now = performance.now();
  let delay: number;

  switch (phase) {
    case "countdown": {
      const left = COUNTDOWN_MS - (now - phaseStart);
      if (left <= 0) {
        beginCapture(now);
        delay = 0;
      } else {
        drawLive();
        drawCountdown(Math.ceil(left / 1000));
        delay = 50;
      }
      break;
    }
    case "capturing": {
      if (accCtx) {
        // El cuadro de detección sólo se estampa en el último fotograma.
        const last = frame === total - 1;
        if (hasFreshPeople()) lastSeen = people;
        drawSkeleton(accCtx, ACC_W, ACC_H, ACC_W / cssWidth);
        if (last) drawBoxes(accCtx, ACC_W, ACC_H, ACC_W / cssWidth, lastSeen);
        recordSkeleton(ACC_W, ACC_H, last ? lastSeen : null);
        drawWaterMark(accCtx, ACC_W, ACC_W / cssWidth);
      }
      addVideoFrames(frame);
      frame++;
      blit();
      // Vista previa: el cuadro se ve en cada fotograma pero no se estampa en
      // la composición (sólo en el último, que ya lo trae y no necesita esto).
      if (frame < total && canvas && g) {
        drawBoxes(g, canvas.width, canvas.height, dpr);
      }
      scope.postMessage({
        type: "progress",
        remaining: ((total - frame) * interval) / 1000,
      });
      if (frame >= total) {
        finishCapture();
        delay = 100;
      } else {
        // Sin deriva: cada fotograma se agenda respecto al inicio.
        delay = Math.max(0, captureStart + frame * interval - performance.now());
      }
      break;
    }
    case "done":
      blit();
      delay = 100;
      break;
    default:
      drawLive();
      delay = 1000 / Math.max(1, config?.fps ?? 10);
  }

  loopTimer = setTimeout(tick, delay);
}

function beginCapture(now: number) {
  if (!config) return;
  // fps y time quedan fijos durante toda la captura.
  captureFps = Math.max(1, config.fps);
  interval = 1000 / captureFps;
  total = Math.max(1, Math.round(captureFps * config.time));
  frame = 0;
  captureStart = now;
  svgLines = [];
  lastSeen = [];
  captureEpoch = Date.now();

  if (accCtx) {
    accCtx.fillStyle = config.background;
    accCtx.fillRect(0, 0, ACC_W, ACC_H);
  }
  setPhase("capturing");
}

function finishCapture() {
  setPhase("done");
  acc?.convertToBlob({ type: "image/png" }).then((blob) => {
    if (phase === "done") scope.postMessage({ type: "png", blob });
  });
  const svg = buildSvg();
  if (svg) scope.postMessage({ type: "svg", blob: svg });
  void finalizeVideo(session);
}

// ---- Video MP4 ------------------------------------------------------------

async function discardVideo() {
  const output = videoOutput;
  videoOutput = videoSource = videoTarget = null;
  videoPending = [];
  videoFailed = false;
  try {
    await output?.cancel();
  } catch {
    // Ya cancelado o nunca iniciado.
  }
}

// Crea el archivo MP4 y arranca el codificador. Si H.264 no está disponible,
// no hay video y solo se ofrece el PNG.
async function prepareVideo(id: number) {
  await discardVideo();
  if (!acc) return;
  try {
    const codec = await getFirstEncodableVideoCodec(["avc"], {
      width: ACC_W,
      height: ACC_H,
      quality: QUALITY_HIGH,
    });
    if (!codec || id !== session) return;

    const target = new BufferTarget();
    const output = new Output({
      format: new Mp4OutputFormat({ fastStart: "in-memory" }),
      target,
    });
    const source = new CanvasSource(acc, { codec, quality: QUALITY_HIGH });
    output.addVideoTrack(source, { frameRate: VIDEO_FPS });
    await output.start();

    if (id !== session) {
      await output.cancel();
      return;
    }
    videoOutput = output;
    videoSource = source;
    videoTarget = target;
  } catch {
    videoOutput = videoSource = videoTarget = null;
  }
}

// Añade al video los fotogramas de 1/VIDEO_FPS s que cubre el fotograma
// capturado `i`. add() copia el canvas en el momento de la llamada, por eso
// se invoca justo después de estampar.
function addVideoFrames(i: number) {
  if (!videoSource) return;
  const from = Math.ceil((i * VIDEO_FPS) / captureFps);
  const to = Math.ceil(((i + 1) * VIDEO_FPS) / captureFps);
  for (let j = from; j < to; j++) {
    videoPending.push(
      videoSource.add(j / VIDEO_FPS, 1 / VIDEO_FPS).catch(() => {
        videoFailed = true;
      }),
    );
  }
}

async function finalizeVideo(id: number) {
  const output = videoOutput;
  const source = videoSource;
  const target = videoTarget;
  if (!output || !source || !target) {
    scope.postMessage({ type: "video", blob: null });
    return;
  }
  try {
    // Mantiene la composición final VIDEO_HOLD_S segundos.
    const start = Math.ceil((total * VIDEO_FPS) / captureFps);
    for (let j = start; j < start + VIDEO_HOLD_S * VIDEO_FPS; j++) {
      await source.add(j / VIDEO_FPS, 1 / VIDEO_FPS);
    }
    await Promise.all(videoPending);
    if (videoFailed) throw new Error("encode failed");
    await output.finalize();
    if (id !== session || !target.buffer) return;
    scope.postMessage({
      type: "video",
      blob: new Blob([target.buffer], { type: "video/mp4" }),
    });
  } catch {
    if (id === session) scope.postMessage({ type: "video", blob: null });
  } finally {
    if (id === session) videoOutput = videoSource = videoTarget = null;
    videoPending = [];
    videoFailed = false;
  }
}

// Copia la composición al canvas visible, escalada.
function blit() {
  if (!canvas || !g || !acc) return;
  g.imageSmoothingQuality = "high";
  g.drawImage(acc, 0, 0, canvas.width, canvas.height);
}

// Vista en vivo: fondo + esqueleto actual (o aviso si no hay datos).
function drawLive() {
  if (!canvas || !g || !config) return;
  const { width, height } = canvas;
  drawBackground(g, width, height);
  drawWaterMark(g, width, dpr);
  if (!hasFreshPeople()) {
    g.fillStyle = "#808080";
    g.font = `${14 * dpr}px sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("Esperando datos...", width / 2, height / 2);    
    return;
  }
  drawSkeleton(g, width, height, dpr);
  drawBoxes(g, width, height, dpr);
}

function drawCountdown(n: number) {
  if (!canvas || !g) return;
  const size = canvas.height * 0.4;
  g.font = `700 ${size}px sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineWidth = size * 0.04;
  g.strokeStyle = "black";
  g.fillStyle = "white";
  g.strokeText(String(n), canvas.width / 2, canvas.height / 2);
  g.fillText(String(n), canvas.width / 2, canvas.height / 2);

}

function hasFreshPeople() {
  return people.length > 0 && performance.now() - lastDataAt < STALE_MS;
}

// pxPerCss: píxeles del canvas por píxel CSS (dpr en vivo; ACC_W/ancho CSS en
// la composición), para que el grosor se vea igual en ambos.
function drawSkeleton(ctx: Ctx2D, width: number, height: number, pxPerCss: number) {
  if (!config || !hasFreshPeople()) return;
  ctx.lineWidth = config.thickness * pxPerCss;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
      
  for (const person of people) {
    for (const [part, from, to] of SEGMENTS) {
      const a = person[from];
      const b = person[to];
      if (!a || !b) continue;
      ctx.strokeStyle = config.colors[part];
      ctx.beginPath();
      ctx.moveTo(a.x * width, a.y * height);
      ctx.lineTo(b.x * width, b.y * height);
      ctx.stroke();
    }
  }
}

const esc = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const n = (v: number) => Math.round(v * 10) / 10;

const BOX_COLOR = "black";

// Cuadro de detección de una persona y su etiqueta con el % de certeza, en
// píxeles del canvas. `box` trae 4 esquinas normalizadas; se usa su envolvente.
function personBox(person: Person, width: number, height: number, pxPerCss: number) {
  const pts = Array.isArray(person.box) ? person.box : [];
  const xs = pts.map((p) => p.x).filter(Number.isFinite);
  const ys = pts.map((p) => p.y).filter(Number.isFinite);
  if (xs.length === 0 || ys.length === 0) return null;
  const x = Math.min(...xs) * width;
  const y = Math.min(...ys) * height;
  const w = Math.max(...xs) * width - x;
  const h = Math.max(...ys) * height - y;
  const size = 12 * pxPerCss;
  const pct = Number.isFinite(person.confidence)
    ? `${Math.round(person.confidence * 100)}%`
    : "";
  // La etiqueta va sobre el cuadro; si no cabe arriba, dentro.
  const above = y - 4 * pxPerCss >= size;
  return {
    x,
    y,
    w,
    h,
    size,
    label: pct,
    lx: x,
    ly: above ? y - 4 * pxPerCss : y + size + 2 * pxPerCss,
    lineWidth: 1.5 * pxPerCss,
  };
}

// Sin `list` dibuja la detección actual (si es fresca); con `list`, esa lista.
function drawBoxes(
  ctx: Ctx2D,
  width: number,
  height: number,
  pxPerCss: number,
  list?: Person[],
) {
  const source = list ?? (hasFreshPeople() ? people : []);
  for (const person of source) {
    const b = personBox(person, width, height, pxPerCss);
    if (!b) continue;
    ctx.strokeStyle = BOX_COLOR;
    ctx.lineWidth = b.lineWidth;
    ctx.lineJoin = "miter";
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    if (b.label) {
      ctx.fillStyle = BOX_COLOR;
      ctx.font = `${b.size}px sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(b.label, b.lx, b.ly);
    }
  }
}

// Guarda los trazos de este fotograma, los mismos que drawSkeleton dibuja en la
// composición. Todo lo del fotograma va en un <g data-t="..."> con el instante
// (ms Unix) en que se añadió; cada cuerpo es un <g data-person> dentro de él,
// así todas las líneas de un cuerpo comparten el mismo timestamp. En el último
// fotograma cada cuerpo incluye además su <rect class="box"> y el % de certeza
// (de la última detección válida, `boxesFrom`).
function recordSkeleton(width: number, height: number, boxesFrom: Person[] | null) {
  if (!config) return;
  const skeletons = hasFreshPeople() ? people : [];
  const boxed = boxesFrom ?? [];
  const bodies: string[] = [];
  for (let index = 0; index < Math.max(skeletons.length, boxed.length); index++) {
    const lines: string[] = [];
    const person = skeletons[index];
    if (person) {
      for (const [part, from, to] of SEGMENTS) {
        const a = person[from];
        const b = person[to];
        if (!a || !b) continue;
        lines.push(
          `<line x1="${n(a.x * width)}" y1="${n(a.y * height)}" x2="${n(b.x * width)}" y2="${n(b.y * height)}" stroke="${esc(config.colors[part])}"/>`,
        );
      }
    }
    const b = boxed[index] && personBox(boxed[index], width, height, width / cssWidth);
    if (b) {
      lines.push(
        `<rect class="box" x="${n(b.x)}" y="${n(b.y)}" width="${n(b.w)}" height="${n(b.h)}" fill="none" stroke="${BOX_COLOR}" stroke-width="${n(b.lineWidth)}"/>`,
      );
      if (b.label) {
        lines.push(
          `<text class="box-label" x="${n(b.lx)}" y="${n(b.ly)}" fill="${BOX_COLOR}" stroke="none" font-family="sans-serif" font-size="${n(b.size)}">${esc(b.label)}</text>`,
        );
      }
    }
    if (lines.length) bodies.push(`<g data-person="${index}">`, ...lines, `</g>`);
  }
  if (!bodies.length) return;
  svgLines.push(`<g data-t="${Date.now()}" data-frame="${frame}">`, ...bodies, `</g>`);
}

// SVG de la composición final: fondo y trazos en orden (sin marca de agua).
// Es texto generado aquí (sin scripts ni contenido externo).
function buildSvg(): Blob | null {
  if (!config) return null;
  const k = ACC_W / cssWidth;
  const svg = [
    // data-t (en los <g>) y data-start/end: milisegundos Unix. Para reproducir:
    // mostrar cada <g data-t> en (data-t - data-start) ms.
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ACC_W} ${ACC_H}" width="${ACC_W}" height="${ACC_H}" data-start="${captureEpoch}" data-end="${Date.now()}" data-fps="${captureFps}" data-time-unit="ms">`,
    `<rect width="${ACC_W}" height="${ACC_H}" fill="${esc(config.background)}"/>`,
    `<g stroke-width="${n(config.thickness * k)}" stroke-linecap="round" stroke-linejoin="round" fill="none">`,
    ...svgLines,
    `</g>`,
    `</svg>`,
  ].join("\n");
  return new Blob([svg], { type: "image/svg+xml" });
}

function drawBackground(ctx: Ctx2D, width: number, height: number) {
  if (!config) return;
  ctx.fillStyle = config.background;
  ctx.fillRect(0, 0, width, height);
}

// pxPerCss: igual que en drawSkeleton (dpr en vivo; ACC_W/ancho CSS en la composición).
function drawWaterMark(ctx: Ctx2D, width: number, pxPerCss: number) {
  ctx.fillStyle = "#808080";
  ctx.font = `${10 * pxPerCss}px sans-serif`;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText("canon v.3 / NEOCRXFT", width - 5 * pxPerCss, 10 * pxPerCss);
  ctx.fillText("@mahg_mx", width - 7 * pxPerCss, 22 * pxPerCss);
}
