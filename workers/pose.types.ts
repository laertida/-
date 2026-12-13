import type { BodyPart } from "@context/selection.context";

// Tipos compartidos entre el hilo principal (χφ) y el worker (pose.worker.ts).

export type Keypoint = { x: number; y: number };

export type KeypointName =
  | "nose"
  | "left_eye"
  | "right_eye"
  | "left_ear"
  | "right_ear"
  | "left_shoulder"
  | "right_shoulder"
  | "left_elbow"
  | "right_elbow"
  | "left_wrist"
  | "right_wrist"
  | "left_hip"
  | "right_hip"
  | "left_knee"
  | "right_knee"
  | "left_ankle"
  | "right_ankle";

// Coordenadas normalizadas (0..1) respecto al frame de la cámara.
export type Person = {
  id: number;
  proximity: number;
  confidence: number;
  box: Keypoint[];
} & Partial<Record<KeypointName, Keypoint>>;

export type WebSocketPayload = { people: Person[] };

// Partes del cuerpo con color propio: la misma unión que usa SelectionType.
export type ColorKey = BodyPart;

// Lo que el worker necesita saber de SelectionContext para dibujar.
export type RenderConfig = {
  fps: number; // fotogramas por segundo (vista en vivo y captura)
  time: number; // segundos que dura la captura
  thickness: number; // px CSS
  background: string;
  colors: Record<ColorKey, string>;
};

// Hilo principal -> worker
export type MainToWorker =
  | {
      type: "init";
      canvas: OffscreenCanvas;
      url: string;
      width: number; // px CSS
      height: number;
      dpr: number;
      config: RenderConfig;
    }
  | { type: "resize"; width: number; height: number; dpr: number }
  | { type: "config"; config: RenderConfig }
  // Inicia cuenta regresiva + captura.
  | { type: "start" }
  // Cancela y vuelve a la vista en vivo.
  | { type: "cancel" };

// idle: vista en vivo | countdown: cuenta regresiva | capturing: apilando
// fotogramas | done: composición terminada.
export type CapturePhase = "idle" | "countdown" | "capturing" | "done";

// Worker -> hilo principal
export type WorkerToMain =
  | { type: "phase"; phase: CapturePhase }
  | { type: "progress"; remaining: number } // segundos que faltan
  | { type: "png"; blob: Blob } // composición final, lista para guardar
  | { type: "svg"; blob: Blob } // misma composición en vectores (copia a S3)
  // Video MP4 de la captura. blob = null si el navegador no puede codificar
  // H.264 (WebCodecs) o falló la codificación.
  | { type: "video"; blob: Blob | null };
