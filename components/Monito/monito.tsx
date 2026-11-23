"use client";
import { useContext } from "react";
import { SelectionContext, type BodyPart } from "@context/selection.context";
import { Line } from "./line";
import { Circle } from "./circle";

export const Monito = () => {
  const lines: Record<BodyPart, number[]> = {
    "eyes": [116.27, 13.76, 153.59, 7.85, 171.15, 26.75, 190.91, 7.85, 228.23, 13.76],
    "trunk": [
      265.54, 127.11, 241.34, 436.32, 109.59, 436.32, 80.83, 127.11, 265.54,
      127.11,
    ],
    "rightBicep": [80.83, 127.11, 45.67, 267.3], // antebrazo derecho
    "rightForearm": [45.67, 267.3, 41.83, 282.6, 10, 412.4], // brazo derecho 
    "rightThigh": [109.59, 436.32, 100.14, 667.94, 100.14, 674.41], //fémur derecho 
    "rightShin": [100.14, 674.41, 100.14, 882.88], // tibia derecha 
    "leftBicep": [301.69, 269.62, 265.54, 127.11], // brazo izquierdo 
    "leftForearm": [336.78, 412.4, 304.98, 282.6, 301.69, 269.62], // antebrazo izquierdo 
    "leftThigh": [241.34, 436.32, 267.52, 667.94], // fémur izquierdo
    "leftShin": [267.73, 674.4, 274.65, 882.88], // tibia izquierda  
  };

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

  const { selection } = useContext(SelectionContext);
  return (
    <svg viewBox="0 0 346.78 893.37">
      {
        (Object.keys(lines) as BodyPart[]).map((key)=>{
          return <Line key={key} name={key} points={lines[key]} stroke={selection[key]} strokeWidth={selection.thickness}/>
        })
      }
      {circles.map((circle, i) => {
        return <Circle key={i} x={circle[0]} y={circle[1]} r={circle[2]} />;
      })}
    </svg>
  );
};
