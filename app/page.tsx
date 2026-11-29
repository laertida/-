import Image from "next/image";
import styles from "./main.module.css";
import flipPhone from '@/public/girartelefono.svg'; 
import { Stage } from "@components";

export default function Home() {
  return (
    <main>
      <section className={styles["init-message"]}>
        <h1>GIRA TU TELÉFONO</h1>
        <img src={flipPhone.src} />
      </section>
      <Stage />
    </main>
  );
}
