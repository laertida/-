// Worker: recibe los puntos por WebSocket, los dibuja en vivo y, al recibir
// "start", hace la cronofotografía: cuenta regresiva y luego apila un
// fotograma cada 1/fps segundos durante `time` segundos, todos con la misma
// opacidad. Todo ocurre fuera del hilo principal, sobre un OffscreenCanvas.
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
let interval = 100;
let loopTimer: ReturnType<typeof setTimeout> | undefined;

scope.onmessage = (event) => {
  const msg = event.data;
  switch (msg.type) {
    case "init":
      canvas = msg.canvas;
      g = canvas.getContext("2d");
      config = msg.config;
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
        setPhase("countdown");
        wake();
      }
      break;
    case "cancel":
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
      if (accCtx && acc) drawSkeleton(accCtx, ACC_W, ACC_H, ACC_W / cssWidth);
      frame++;
      blit();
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
  const fps = Math.max(1, config.fps);
  interval = 1000 / fps;
  total = Math.max(1, Math.round(fps * config.time));
  frame = 0;
  captureStart = now;

  acc = new OffscreenCanvas(ACC_W, ACC_H);
  accCtx = acc.getContext("2d");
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

  g.fillStyle = config.background;
  g.fillRect(0, 0, width, height);

  if (!hasFreshPeople()) {
    g.fillStyle = "#808080";
    g.font = `${14 * dpr}px sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("Esperando datos...", width / 2, height / 2);
    return;
  }
  drawSkeleton(g, width, height, dpr);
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
