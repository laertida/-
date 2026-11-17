import styles from "./color-selector.module.css";
export const ColorSelector = ({ colors }) => {
  const style = {
    width: "100%",
    display: "grid",
    gridTemplateColumns: "1fr",
    gridTemplateRows: `repeat(${colors.length}, 1fr)`,
    flexWrap: "wrap",
  };
  return (
    <ul style={style} className={styles["color-selector"]}>
      {colors.map((color, i) => {
        const styleOption = {
          backgroundColor: color,
        };
        return <li style={styleOption} key={i}></li>;
      })}
    </ul>
  );
};
