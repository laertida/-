"use client";

import { useContext, useEffect, useRef, useState } from "react";
import { SelectionContext, type SelectionType } from "@context/selection.context";
import type {
  CapturePhase,
  MainToWorker,
  RenderConfig,
  WorkerToMain,
} from "@workers/pose.types";
import styles from "./χφ.module.css";

const toRenderConfig = (s: SelectionType): RenderConfig => ({
  fps: s.fps,
  time: s.time,
  thickness: s.thickness * 0.3,
  background: s.background,
  colors: {
    eyes: s.eyes,
    trunk: s.trunk,
    rightBicep: s.rightBicep,
    rightForearm: s.rightForearm,
    rightThigh: s.rightThigh,
    rightShin: s.rightShin,
    leftBicep: s.leftBicep,
    leftForearm: s.leftForearm,
    leftThigh: s.leftThigh,
    leftShin: s.leftShin,
  },
});

// En el celular el servidor no está en "localhost": por defecto se usa el
// mismo host desde el que se abrió la página. Se puede fijar con
// NEXT_PUBLIC_POSE_WS_URL (se resuelve en el build).
const wsUrl = () =>
  process.env.NEXT_PUBLIC_POSE_WS_URL ??
  `ws://${window.location.hostname}:8080`;
const dateString = new Date();
const fileName = (ext: "png" | "mp4") => `canon-v3-${dateString.toISOString().split('T')[0]}.${ext}`;

// Copia del SVG a S3 (bucket privado); el PNG y el video no se suben. Pide a la API una política firmada de 60 s y
// sube directo a S3. Nunca bloquea ni rompe el guardado: los errores se ignoran.
// Se define NEXT_PUBLIC_UPLOAD_URL en el build; sin ella no hace nada.
const uploadSvg = async (blob: Blob) => {
  const endpoint = process.env.NEXT_PUBLIC_UPLOAD_URL;
  if (!endpoint) return;
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: "svg" }),
    });
    if (!res.ok) return;
    const { url, fields } = (await res.json()) as {
      url: string;
      fields: Record<string, string>;
    };
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    form.append("file", blob); // el campo "file" debe ir al final
    await fetch(url, { method: "POST", body: form });
  } catch {
    // Sin red o bloqueado por rate limit: la copia se omite.
  }
};

const download = (blob: Blob, ext: "png" | "mp4") => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName(ext);
  a.click();
  URL.revokeObjectURL(url);
};

// Menú nativo de compartir (requiere HTTPS); si no hay, se descarga.
// `svg` es la composición vectorial: se sube a S3 sea cual sea el archivo compartido.
const shareFile = async (blob: Blob, ext: "png" | "mp4", svg: Blob | null) => {
  // Sin await: navigator.share necesita ejecutarse dentro del gesto del usuario.
  if (svg) void uploadSvg(svg);
  const file = new File([blob], fileName(ext), { type: blob.type });
  if (!navigator.canShare?.({ files: [file] })) {
    download(blob, ext);
    return;
  }
  try {
    await navigator.share({ files: [file], title: `canon-v3-${dateString.toISOString().split('T')[0]}` });
  } catch (e) {
    // AbortError: el usuario cerró el menú. Otro error: se descarga.
    if (!(e instanceof DOMException && e.name === "AbortError")) {
      download(blob, ext);
    }
  }
};

export const χφ = () => {
  const { selection } = useContext(SelectionContext);
  const hostRef = useRef<HTMLDivElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const selectionRef = useRef(selection);
  const running = selection.running;

  // Estado de la captura, informado por el worker.
  const [phase, setPhase] = useState<CapturePhase>("idle");
  const [remaining, setRemaining] = useState(0);
  const [png, setPng] = useState<Blob | null>(null);
  const [svg, setSvg] = useState<Blob | null>(null);
  // undefined: codificando | null: no disponible | Blob: listo.
  const [video, setVideo] = useState<Blob | null | undefined>(undefined);

  // Última selección disponible para el efecto que crea el worker.
  useEffect(() => {
    selectionRef.current = selection;
  }, [selection]);

  // El worker (y su canvas) viven mientras χφ esté montado, también en el menú
  // (sirve de vista previa). Sin dependencias: CORRER/VOLVER no lo reinician.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    if (!("transferControlToOffscreen" in HTMLCanvasElement.prototype)) {
      console.warn("Este navegador no soporta OffscreenCanvas.");
      return;
    }

    // Un canvas solo puede transferirse una vez a un worker. Se crea aquí
    // (no en el JSX) para que cada ejecución del efecto tenga uno nuevo,
    // también con el doble montaje de React Strict Mode en desarrollo.
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    host.appendChild(canvas);
    const offscreen = canvas.transferControlToOffscreen();

    const worker = new Worker(
      new URL("../../workers/pose.worker.ts", import.meta.url),
      { type: "module" },
    );
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<WorkerToMain>) => {
      const msg = event.data;
      switch (msg.type) {
        case "phase":
          setPhase(msg.phase);
          if (msg.phase !== "done") {
            setPng(null);
            setSvg(null);
            setVideo(undefined);
          }
          break;
        case "progress":
          setRemaining(msg.remaining);
          break;
        case "png":
          setPng(msg.blob);
          break;
        case "svg":
          setSvg(msg.blob);
          break;
        case "video":
          setVideo(msg.blob);
          break;
      }
    };

    const post = (msg: MainToWorker, transfer: Transferable[] = []) =>
      worker.postMessage(msg, transfer);

    const { width, height } = host.getBoundingClientRect();
    post(
      {
        type: "init",
        canvas: offscreen,
        url: wsUrl(),
        width,
        height,
        dpr: window.devicePixelRatio,
        config: toRenderConfig(selectionRef.current),
      },
      [offscreen],
    );

    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) {
        post({ type: "resize", width, height, dpr: window.devicePixelRatio });
      }
    });
    ro.observe(host);

    return () => {
      ro.disconnect();
      worker.terminate(); // cierra también el WebSocket
      workerRef.current = null;
      canvas.remove();
    };
  }, []);

  // CORRER inicia la cuenta regresiva y la captura; VOLVER las cancela.
  useEffect(() => {
    workerRef.current?.postMessage({
      type: running ? "start" : "cancel",
    } satisfies MainToWorker);
  }, [running]);

  // Los sliders y colores se reflejan en vivo en el worker.
  useEffect(() => {
    workerRef.current?.postMessage({
      type: "config",
      config: toRenderConfig(selection),
    } satisfies MainToWorker);
  }, [selection]);

  const canShare = typeof navigator !== "undefined" && "canShare" in navigator;

  return (
    <div className={styles["χφ"]} ref={hostRef}>
      {phase === "capturing" && (
        <p className={styles.rec}>● {Math.ceil(remaining)} s</p>
      )}
      {phase === "done" && png && (
        <div className={styles.actions}>
          {/* <button className={styles.btn} onClick={() => download(png, "png")}> */}
          {/*   GUARDAR IMAGEN */}
          {/* </button> */}
          {/* {video && ( */}
          {/*   <button className={styles.btn} onClick={() => download(video, "mp4")}> */}
          {/*     GUARDAR VIDEO */}
          {/*   </button> */}
          {/* )} */}
          {canShare && (
            <button className={styles.btn} onClick={() => shareFile(png, "png", svg)}>
              COMPARTIR IMAGEN
            </button>
          )}
          {canShare && video && (
            <button className={styles.btn} onClick={() => shareFile(video, "mp4", svg)}>
              COMPARTIR VIDEO
            </button>
          )}
          {video === undefined && (
            <span className={styles.status}>Preparando video…</span>
          )}
        </div>
      )}
    </div>
  );
};
