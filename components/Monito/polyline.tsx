"use client";

export const Polyline = ({ points, stroke }) => {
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
