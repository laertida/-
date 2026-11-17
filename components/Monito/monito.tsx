"use client";
import { Line } from "./line";
import { Polyline } from "./polyline";
import { Circle } from "./Circle";

export const Monito = () => {
  const lines = [
    [116.27, 13.76, 153.59, 7.85, 171.15, 26.75, 190.91, 7.85, 228.23, 13.76],
    [
      265.54, 127.11, 241.34, 436.32, 109.59, 436.32, 80.83, 127.11, 265.54,
      127.11,
    ],
    [45.67, 267.3, 41.83, 282.6, 10, 412.4], // brazo derecho
    [80.83, 127.11, 45.67, 267.3], // antebrazo derecho
    [301.69, 269.62, 265.54, 127.11], // brazo izquierdo
    [336.78, 412.4, 304.98, 282.6, 301.69, 269.62], // antebrazo izquierdo
    [267.73, 674.4, 274.65, 882.88], // tibia izquierda
    [241.34, 436.32, 267.52, 667.94], // fémur izquierdo
    [100.14, 674.41, 100.14, 882.88], // tibia derecha
    [109.59, 436.32, 100.14, 667.94, 100.14, 674.41], //fémur derecho
  ];

  const circles = [
    [118.71, 11.88],
    [228.23, 11.88],
    [80.83, 127.11],
    [265.54, 127.11],
    [45.67, 269.62],
    [301.69, 269.62],
    [10, 412.4],
    [336.78, 412.4],
    [109.37, 436.32],
    [241.34, 435.37],
    [267.73, 671.17],
    [98.97, 671.86],
    [100.14, 882.88],
    [274.65, 882.88],
  ];
  return (
    <svg viewBox="0 0 346.78 893.37">
      {lines.map((line, i) => {
        return <Line key={i} points={line} stroke={"black"} />;
      })}
      {circles.map((circle, i) => {
        return <Circle key={i} x={circle[0]} y={circle[1]} r={circle[2]} />;
      })}
    </svg>
  );
};
