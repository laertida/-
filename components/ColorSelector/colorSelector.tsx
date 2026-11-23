import { useContext } from "react";
import type { CSSProperties } from "react";
import { SelectionContext } from "@context/selection.context";
import styles from "./color-selector.module.css";

type ColorSelectorProps = {
  colors: string[];
};

export const ColorSelector = ({ colors }: ColorSelectorProps) => {
  const style: CSSProperties = {
    width: "100%",
    display: "grid",
    gridTemplateColumns: "1fr",
    gridTemplateRows: `repeat(${colors.length}, 1fr)`,
    flexWrap: "wrap",
  };

  const { selection, setSelection } = useContext(SelectionContext);
  const { selected } = selection; 
  
  return (
    <ul style={style} className={styles["color-selector"]}>
      {colors.map((color, i) => {
        const styleOption = {
          backgroundColor: color,
        };
        return <li style={styleOption} key={i} onClick={()=>{
          console.log(`${selected}: ${color}`)
          setSelection((old)=>({...old, [selected]: color}))}} ></li>;
      })}
    </ul>
    );
};
