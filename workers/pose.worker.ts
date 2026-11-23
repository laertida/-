// Worker: recibe los puntos por WebSocket y los dibuja en un OffscreenCanvas.
// Todo el trabajo (red, JSON.parse, dibujo) ocurre fuera del hilo principal.
import type {
  ColorKey,
  KeypointName,
  MainToWorker,
  Person,
  RenderConfig,
  WebSocketPayload,
} from "@workers/pose.types";

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<MainToWorker>) => void) | null;
};

const RECONNECT_MS = 2000;
// Si no llegan datos en este tiempo, se deja de dibujar el último esqueleto.
const STALE_MS = 1000;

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

let canvas: OffscreenCanvas | null = null;
let g: OffscreenCanvasRenderingContext2D | null = null;
let config: RenderConfig | null = null;
let dpr = 1;

let people: Person[] = [];
let lastDataAt = 0;

let socket: WebSocket | null = null;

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
  }
};

function resize(width: number, height: number, ratio: number) {
  if (!canvas) return;
  dpr = ratio;
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
}

function connect(url: string) {
  socket = new WebSocket(url);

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
  socket.onerror = () => socket?.close();
}

// El hilo principal detiene todo con worker.terminate().
// Bucle de dibujo con el ritmo (fps) elegido en el slider.
function tick() {
  draw();
  const fps = Math.max(1, config?.fps ?? 10);
  setTimeout(tick, 1000 / fps);
}

function draw() {
  if (!canvas || !g || !config) return;
  const { width, height } = canvas;

  g.fillStyle = config.background;
  g.fillRect(0, 0, width, height);

  const fresh = performance.now() - lastDataAt < STALE_MS;
  if (!fresh || people.length === 0) {
    g.fillStyle = "#808080";
    g.font = `${14 * dpr}px sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("Esperando datos...", width / 2, height / 2);
    return;
  }

  g.lineWidth = config.thickness * dpr;
  g.lineCap = "round";
  g.lineJoin = "round";

  for (const person of people) {
    for (const [part, from, to] of SEGMENTS) {
      const a = person[from];
      const b = person[to];
      if (!a || !b) continue;
      g.strokeStyle = config.colors[part];
      g.beginPath();
      g.moveTo(a.x * width, a.y * height);
      g.lineTo(b.x * width, b.y * height);
      g.stroke();
    }
  }
}
