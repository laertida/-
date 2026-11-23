import styles from "./background.module.css";

import { useContext } from "react"; 
import { SelectionContext } from "@context/selection.context";

export const Background = () => {

  const {selection, setSelection} = useContext(SelectionContext);
  
  return (
    <div className={styles.background}>
      <p>FONDO</p>
      <div style={{backgroundColor: selection.background }} className={styles.selector} onClick={()=>{
        setSelection((old)=>({...old, selected: "background" }))
      }}></div>
    </div>
  )

}
