"use client";

type PolylineProps = {
  points: Array<number | string>;
  stroke: string;
};

export const Polyline = ({ points, stroke }: PolylineProps) => {
  return (
    <polyline
      points={points.join(" ")}
      stroke={stroke}
      fill={"none"}
      onClick={() => {
        console.log("hi");
      }}
    />
  );
};
