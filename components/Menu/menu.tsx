"use client";
import { useContext, useEffect, useLayoutEffect, useRef } from "react";
import { SelectionContext } from "@context/selection.context";
import styles from "./menu.module.css";
import { Background, Config, Slider, χφ } from "@components";

type NumericField = "fps" | "time" | "thickness";

type MenuProps = {
  swapped: boolean;
};

export const Menu = ({ swapped }: MenuProps) => {
  const { selection, setSelection } = useContext(SelectionContext);
  const running = selection.running;
  const setRunning = (value: boolean) =>
    setSelection((prev) => ({ ...prev, running: value }));
  const configRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  // Guarda la posición horizontal previa de cada columna para la técnica FLIP.
  const prev = useRef<{ config: number | null; canvas: number | null }>({
    config: null,
    canvas: null,
  });

  // Expone el alto del canvas (caja negra 16:9) como variable CSS en la
  // columna de configuración. Así el bloque de color (.color) puede ocupar
  // exactamente ese alto en vez de un 80vh fijo que lo hacía más alto que el
  // canvas. Se recalcula con ResizeObserver y al redimensionar.
  useLayoutEffect(() => {
    const config = configRef.current;
    const canvas = canvasRef.current;
    if (!config || !canvas) return;

    const sync = () => {
      const h = canvas.getBoundingClientRect().height;
      config.style.setProperty("--canvas-height", `${h}px`);
      config.style.minHeight = `${h}px`;
    };
    sync();

    const ro = new ResizeObserver(sync);
    ro.observe(canvas);
    window.addEventListener("resize", sync);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", sync);
    };
  }, [swapped]);

  // FLIP: tras cambiar el layout (grid-column), medimos la nueva posición de
  // cada columna, la comparamos con la anterior y animamos la diferencia de
  // translateX a 0. Así el salto entre 4fr/6fr se convierte en un deslizamiento
  // suave, exacto para cualquier ancho y gap (no depende de valores fijos).
  useLayoutEffect(() => {
    const config = configRef.current;
    const canvas = canvasRef.current;
    if (!config || !canvas) return;

    // Con el canvas a pantalla completa la config está oculta (rect = 0):
    // se descarta la posición previa para no animar desde valores falsos.
    if (running) {
      prev.current = { config: null, canvas: null };
      return;
    }

    const nowConfig = config.getBoundingClientRect().left;
    const nowCanvas = canvas.getBoundingClientRect().left;
    const before = prev.current;

    const animate = (
      el: HTMLElement,
      fromLeft: number | null,
      toLeft: number,
    ) => {
      if (fromLeft == null) return;
      const delta = fromLeft - toLeft;
      if (!delta) return;
      el.animate(
        [
          { transform: `translateX(${delta}px)` },
          { transform: "translateX(0)" },
        ],
        { duration: 350, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    };

    animate(config, before.config, nowConfig);
    animate(canvas, before.canvas, nowCanvas);

    prev.current = { config: nowConfig, canvas: nowCanvas };
  }, [swapped, running]);

  // Esc vuelve al menú mientras se corre.
  useEffect(() => {
    if (!running) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setRunning(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const setField = (field: NumericField) => (value: number) =>
    setSelection((prev) => ({ ...prev, [field]: value }));

  return (
    <section
      className={`${styles.menu} ${swapped ? styles.swapped : ""} ${running ? styles.running : ""}`}
    >
      <div className={styles.config} ref={configRef}>
        <Config />
        <div className={styles.sliders}>
          <Background />
          <Slider
            name="CUADROS POR SEGUNDO"
            min={1}
            max={24}
            value={selection.fps}
            onChange={setField("fps")}
          />
          <Slider
            name="TIEMPO (SEG)"
            min={1}
            max={60}
            value={selection.time}
            onChange={setField("time")}
          />
          <Slider
            name="GROSOR DE LÍNEA"
            min={10}
            max={150}
            value={selection.thickness}
            onChange={setField("thickness")}
          />
        </div>
        
      </div>
      <div className={styles.canvas} ref={canvasRef}>
        <χφ />
        {!running && <button onClick={() => setRunning(true)}>ACCIÓN</button>}
      </div>
      {running && (
        <button className={styles.exit} onClick={() => setRunning(false)}>
          VOLVER
        </button>
      )}
    </section>
  );
};
