"use client";

import { useLayoutEffect, useRef } from "react";
import styles from "./menu.module.css";
import { Config, Slider, χφ } from "@components";

export const Menu = ({ swapped }) => {
  const configRef = useRef(null);
  const canvasRef = useRef(null);
  // Guarda la posición horizontal previa de cada columna para la técnica FLIP.
  const prev = useRef({ config: null, canvas: null });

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

    const nowConfig = config.getBoundingClientRect().left;
    const nowCanvas = canvas.getBoundingClientRect().left;
    const before = prev.current;

    const animate = (el, fromLeft, toLeft) => {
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
  }, [swapped]);

  return (
    <section className={`${styles.menu} ${swapped ? styles.swapped : ""}`}>
      <div className={styles.config} ref={configRef}>
        <Config />
        <div className={styles.sliders}>
          <Slider key="fps" name="FPS" min="1" max="24" initial={10} />
          <Slider
            key="time"
            name="TIEMPO (SEG)"
            min="1"
            max="60"
            initial={10}
          />
          <Slider
            key="thicks"
            name="GROSOR DE LÍNEA"
            min="1"
            max="10"
            initial={5}
          />
          <button>CORRER</button>
        </div>
      </div>
      <div className={styles.canvas} ref={canvasRef}>
        <χφ />
      </div>
    </section>
  );
};
