import Image from "next/image";
import styles from "./main.module.css";
import flipPhone from '@/public/girartelefono.svg'; 
import { Stage } from "@components";

export default function Home() {
  return (
    <main>
      <section className={styles["init-message"]}>
        <div>
          <h1>Sonríe, <br/> <span> la cámara te está viendo.</span></h1>
          <p>Bienvenidx a la interfaz visual de canon v.3</p>
          <p>Selecciona una parte del cuerpo en la aplicación, edita en tiempo real los colores,
            cuadros por segundo, tiempo y grosor de línea para crear con tu movimiento.
          </p>
          <p>Para comenzar, gira tu teléfono. ¡Prepara tus mejores pasos!</p>
        </div>
        <img src={flipPhone.src} />
      </section>
      <Stage />
    </main>
  );
}
