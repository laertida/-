"use client";

import styles from "./slider.module.css";
import { useState, type CSSProperties } from "react";

export const Slider = ({ name, min, max, initial, onChange }) => {
  const numMin = Number(min);
  const numMax = Number(max);
  const [value, setValue] = useState(Number(initial));

  const fraction = Math.min(
    1,
    Math.max(0, (value - numMin) / (numMax - numMin)),
  );

  // Fin de la barra negra alineado con el CENTRO del pulgar (ancho 1.5rem):
  // medio pulgar (0.75rem) + fracción * recorrido útil (100% - 1.5rem).
  const fillEnd = `calc(0.75rem + ${fraction} * (100% - 1.5rem))`;

  // El relleno se pinta como un background COMPLETAMENTE resuelto en JS y
  // aplicado en línea sobre el input. No depende de variables CSS ni de
  // calc() en la hoja de estilos, así que ni CSS Modules ni el loader de
  // Tailwind/Turbopack pueden alterarlo. Es la franja gris + barra negra;
  // la pista nativa es transparente para que este fondo se vea.
  const trackBackground = `linear-gradient(to right, #000000 ${fillEnd}, #dcdcdc ${fillEnd}) center / 100% 0.75rem no-repeat`;

  const handleChange = (e) => {
    const newValue = Number(e.target.value);
    setValue(newValue);
    if (onChange) {
      onChange(newValue);
    }
  };

  return (
    <div className={styles.slider}>
      <label htmlFor={name}>{name}</label>

      <div className={styles["slider-control"]}>
        <input
          type="range"
          id={name}
          name={name}
          min={numMin}
          max={numMax}
          step="1"
          value={value}
          onChange={handleChange}
          style={{ background: trackBackground } as CSSProperties}
        />
      </div>

      <div className={styles.tag}>
        <p>{String(min).padStart(2, "0")}</p>
        <p>{String(max).padStart(2, "0")}</p>
      </div>
    </div>
  );
};
