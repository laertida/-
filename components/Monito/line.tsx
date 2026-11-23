"use client";
import { useContext } from "react";
import { SelectionContext, type BodyPart } from "@context/selection.context";

type LineProps = {
  points: Array<number | string>;
  stroke: string;
  name: BodyPart;
  strokeWidth: number;
};

export const Line = ({ points, stroke, name, strokeWidth }: LineProps) => {
  const {selection, setSelection} = useContext(SelectionContext);
  const {selected } = selection; 
  return (
    <polyline
      points={points.join(" ")}
      stroke={stroke}
      strokeWidth={strokeWidth}
      name={name}
      fill={"none"}
      onClick={() => {
        setSelection({...selection, selected: name })
      }}
    />
  );
};
