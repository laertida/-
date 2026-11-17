"use client";
export const Line = ({ points, stroke }) => {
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
