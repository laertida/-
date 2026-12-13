// Lee un SVG de captura de canon v.3 (ver buildSvg en workers/pose.worker.ts).
// El archivo no es de confianza: se interpreta con DOMParser (que no ejecuta
// scripts) y sólo se extraen números y colores. Nunca se inserta en la página.

export type Line = { x1: number; y1: number; x2: number; y2: number; stroke: string };
export type CaptureFrame = { at: number; lines: Line[] }; // at: ms desde el inicio
export type CaptureText = {
  text: string;
  x: number;
  y: number;
  size: number;
  fill: string;
  anchor: CanvasTextAlign;
};
export type Capture = {
  width: number;
  height: number;
  background: string;
  lineWidth: number;
  frames: CaptureFrame[];
  texts: CaptureText[];
  duration: number; // ms
};

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_SIDE = 8192;

const num = (v: string | null, fallback = NaN) => {
  const n = v === null ? NaN : Number(v);
  return Number.isFinite(n) ? n : fallback;
};

export function parseCapture(source: string): Capture {
  const doc = new DOMParser().parseFromString(source, "image/svg+xml");
  const svg = doc.documentElement;
  if (doc.querySelector("parsererror") || svg.localName !== "svg") {
    throw new Error("El archivo no es un SVG válido.");
  }

  const box = (svg.getAttribute("viewBox") ?? "").trim().split(/\s+/).map(Number);
  const [width, height] = [box[2], box[3]];
  if (
    box.length !== 4 ||
    !(width > 0 && width <= MAX_SIDE) ||
    !(height > 0 && height <= MAX_SIDE)
  ) {
    throw new Error("El SVG no tiene un viewBox válido.");
  }

  const groups = Array.from(svg.querySelectorAll("g[data-t]"));
  const raw = groups
    .map((g) => ({
      t: num(g.getAttribute("data-t")),
      lines: Array.from(g.querySelectorAll("line")).map((l) => ({
        x1: num(l.getAttribute("x1")),
        y1: num(l.getAttribute("y1")),
        x2: num(l.getAttribute("x2")),
        y2: num(l.getAttribute("y2")),
        stroke: l.getAttribute("stroke") ?? "white",
      })),
    }))
    .filter((f) => Number.isFinite(f.t))
    .sort((a, b) => a.t - b.t);
  if (raw.length === 0) {
    throw new Error(
      "Este SVG no tiene marcas de tiempo (data-t); no se puede reproducir.",
    );
  }

  // Inicio: data-start (momento en que empezó la captura) o el primer trazo.
  const start = num(svg.getAttribute("data-start"), raw[0].t);
  const fps = Math.max(1, num(svg.getAttribute("data-fps"), 10));
  const frames = raw.map((f) => ({
    at: Math.max(0, f.t - start),
    lines: f.lines.filter(
      (l) =>
        Number.isFinite(l.x1) &&
        Number.isFinite(l.y1) &&
        Number.isFinite(l.x2) &&
        Number.isFinite(l.y2),
    ),
  }));

  const texts: CaptureText[] = Array.from(svg.querySelectorAll("text")).map((t) => {
    const anchor = t.getAttribute("text-anchor");
    return {
      text: t.textContent ?? "",
      x: num(t.getAttribute("x"), 0),
      y: num(t.getAttribute("y"), 0),
      size: num(t.getAttribute("font-size"), 10),
      fill: t.getAttribute("fill") ?? "#808080",
      anchor: anchor === "end" ? "right" : anchor === "middle" ? "center" : "left",
    };
  });

  const strokeGroup = svg.querySelector("g[stroke-width]");
  return {
    width,
    height,
    background: svg.querySelector("rect")?.getAttribute("fill") ?? "black",
    lineWidth: num(strokeGroup?.getAttribute("stroke-width") ?? null, 2),
    frames,
    texts,
    duration: frames[frames.length - 1].at + 1000 / fps,
  };
}

// Dibuja la composición tal como se veía en el instante `time` (ms): fondo,
// todos los fotogramas ya añadidos, en orden, y la marca de agua encima.
export function drawCapture(
  ctx: CanvasRenderingContext2D,
  capture: Capture,
  time: number,
) {
  ctx.fillStyle = capture.background;
  ctx.fillRect(0, 0, capture.width, capture.height);

  ctx.lineWidth = capture.lineWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const frame of capture.frames) {
    if (frame.at > time) break;
    for (const l of frame.lines) {
      ctx.strokeStyle = l.stroke;
      ctx.beginPath();
      ctx.moveTo(l.x1, l.y1);
      ctx.lineTo(l.x2, l.y2);
      ctx.stroke();
    }
  }

  for (const t of capture.texts) {
    ctx.fillStyle = t.fill;
    ctx.font = `${t.size}px sans-serif`;
    ctx.textAlign = t.anchor;
    ctx.textBaseline = "middle";
    ctx.fillText(t.text, t.x, t.y);
  }
}
