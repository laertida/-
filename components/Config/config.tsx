import styles from "./config.module.css";
import { Monito, ColorSelector } from "@components";

export const Config = () => {
  const grayScale = [
    "#000000",
    "#333333",
    "#666666",
    "#999999",
    "#CCCCCC",
    "#FFFFFF",
  ];

  const colorScale = [
    "#0000FE",
    "#FE0000",
    "#FF00FE",
    "#00FEFE",
    "#02FE01",
    "#FFFF01",
  ];

  return (
    <element className={styles.color}>
      <ColorSelector key="gray" colors={grayScale} />
      <Monito />
      <ColorSelector key="color" colors={colorScale} />
    </element>
  );
};
