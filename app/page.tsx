import Image from "next/image";
import styles from "./main.module.css";
import { Stage } from "@components";

export default function Home() {
  return (
    <main>
      <section className={styles["init-message"]}>
        <h1>GIRA TU TELÉFONO</h1>
        <img src="/girartelefono.svg" />
      </section>
      <Stage />
    </main>
  );
}
