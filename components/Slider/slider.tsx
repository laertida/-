"use client";

import styles from "./slider.module.css";
import { type ChangeEvent, type CSSProperties } from "react";

type SliderProps = {
  name: string;
  min: number;
  max: number;
  value: number;
  onChange: (value: number) => void;
};

export const Slider = ({ name, min, max, value, onChange }: SliderProps) => {
  const fraction = Math.min(1, Math.max(0, (value - min) / (max - min)));

  const fillEnd = `calc(0.75rem + ${fraction} * (100% - 1.5rem))`;
  const trackBackground = `linear-gradient(to right, #000000 ${fillEnd}, #dcdcdc ${fillEnd}) center / 100% 0.75rem no-repeat`;

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    onChange(Number(e.target.value));
  };

  return (
    <div className={styles.slider}>
      <label htmlFor={name}>{name} <span>({value})</span></label>

      <div className={styles["slider-control"]}>
        <input
          type="range"
          id={name}
          name={name}
          min={min}
          max={max}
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
