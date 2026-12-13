"use client";

import { useEffect, useRef, useState } from "react";
import {
  MAX_FILE_BYTES,
  drawCapture,
  parseCapture,
  type Capture,
} from "./capture";
import styles from "./player.module.css";

const SPEEDS = [0.25, 0.5, 1, 2, 4];
const seconds = (ms: number) => (ms / 1000).toFixed(1);

export const Player = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const timeRef = useRef(0); // fuente de verdad durante la reproducción
  const [capture, setCapture] = useState<Capture | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState(true);

  const seek = (ms: number) => {
    timeRef.current = ms;
    setTime(ms);
  };

  const load = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    if (file.size > MAX_FILE_BYTES) {
      setError("El archivo es demasiado grande (máx. 20 MB).");
      return;
    }
    try {
      const parsed = parseCapture(await file.text());
      setCapture(parsed);
      setName(file.name);
      seek(0);
      setPlaying(true);
    } catch (e) {
      setCapture(null);
      setPlaying(false);
      setError(e instanceof Error ? e.message : "No se pudo leer el archivo.");
    }
  };

  // Dibuja el instante actual.
  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx && capture) drawCapture(ctx, capture, time);
  }, [capture, time]);

  // Avanza el tiempo mientras se reproduce.
  useEffect(() => {
    if (!playing || !capture) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      let next = timeRef.current + (now - last) * speed;
      last = now;
      if (next >= capture.duration) {
        if (loop) {
          next %= capture.duration;
        } else {
          next = capture.duration;
          setPlaying(false);
        }
      }
      timeRef.current = next;
      setTime(next);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, capture, speed, loop]);

  const togglePlay = () => {
    if (!capture) return;
    if (!playing && timeRef.current >= capture.duration) seek(0);
    setPlaying((p) => !p);
  };

  return (
    <main className={styles.player}>
      <h1>canon v.3 · reproductor</h1>

      <label
        className={`${styles.drop} ${dragging ? styles.dragging : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void load(e.dataTransfer.files[0]);
        }}
      >
        <input
          type="file"
          accept=".svg,image/svg+xml"
          onChange={(e) => {
            void load(e.target.files?.[0]);
            e.target.value = ""; // permite volver a elegir el mismo archivo
          }}
        />
        {name || "Arrastra aquí un SVG de captura o haz clic para elegirlo"}
      </label>

      {error && <p className={styles.error} role="alert">{error}</p>}

      {capture && (
        <>
          <canvas
            ref={canvasRef}
            className={styles.canvas}
            width={capture.width}
            height={capture.height}
          />
          <div className={styles.controls}>
            <button type="button" onClick={togglePlay}>
              {playing ? "PAUSA" : "REPRODUCIR"}
            </button>
            <input
              type="range"
              aria-label="Posición"
              min={0}
              max={Math.round(capture.duration)}
              value={Math.round(time)}
              onChange={(e) => seek(Number(e.target.value))}
            />
            <span>
              {seconds(time)} / {seconds(capture.duration)} s
            </span>
            <select
              aria-label="Velocidad"
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
            >
              {SPEEDS.map((s) => (
                <option key={s} value={s}>
                  {s}×
                </option>
              ))}
            </select>
            <label>
              <input
                type="checkbox"
                checked={loop}
                onChange={(e) => setLoop(e.target.checked)}
              />
              repetir
            </label>
          </div>
        </>
      )}
    </main>
  );
};
