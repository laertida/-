import styles from "./toggle.module.css";

type ToggleProps = {
  checked: boolean;
  onChange?: (checked: boolean) => void;
};

export const Toggle = ({ checked, onChange }: ToggleProps) => {
  return (
    <div className={styles.toggle}>
      <label aria-label="Cambiar de lado">
        <input
          type="checkbox"
          className={styles["simple-toggle-input"]}
          checked={checked}
          onChange={(e) => onChange && onChange(e.target.checked)}
        />
        <div className={styles["simple-toggle-track"]}>
          <span className={`${styles.cavity} ${styles["cavity-left"]}`}></span>
          <span className={styles["cavity-bridge"]}></span>
          <span className={`${styles.cavity} ${styles["cavity-right"]}`}></span>
          <div className={styles["simple-toggle-thumb"]}></div>
        </div>
      </label>
    </div>
  );
};
