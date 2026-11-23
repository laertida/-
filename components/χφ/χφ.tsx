"use client";

import { useContext, useEffect, useRef } from "react";
import { SelectionContext, type SelectionType } from "@context/selection.context";
import type { MainToWorker, RenderConfig } from "@workers/pose.types";
import styles from "./χφ.module.css";

const toRenderConfig = (s: SelectionType): RenderConfig => ({
  fps: s.fps,
  thickness: s.thickness,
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

export const χφ = () => {
  const { selection } = useContext(SelectionContext);
  const hostRef = useRef<HTMLDivElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const selectionRef = useRef(selection);
  const running = selection.running;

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

  // Los sliders y colores se reflejan en vivo en el worker.
  useEffect(() => {
    workerRef.current?.postMessage({
      type: "config",
      config: toRenderConfig(selection),
    } satisfies MainToWorker);
  }, [selection]);

  return (
    <div className={styles["χφ"]} ref={hostRef}>
      {!running && <h2>χφ</h2>}
    </div>
  );
};
