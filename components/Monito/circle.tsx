"use client";

type CircleProps = {
  x: number;
  y: number;
  r?: number;
};

export const Circle = ({ x, y, r = 10 }: CircleProps) => {
  return <circle cx={x} cy={y} r={r} />;
};
