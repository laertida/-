"use client";
import {
  createContext,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";


// Partes del cuerpo con color propio. Fuente única: SelectionType, Line,
// Monito y el worker derivan de aquí.
export type BodyPart =
  | "eyes"
  | "trunk"
  | "rightBicep"
  | "rightForearm"
  | "rightThigh"
  | "rightShin"
  | "leftBicep"
  | "leftForearm"
  | "leftThigh"
  | "leftShin";

export type SelectionType = {
  fps: number;
  time: number;
  thickness: number;
  running: boolean;
  selected: BodyPart | "background";
  background: string; 
  eyes: string;
  trunk: string;
  rightBicep: string;
  rightForearm: string;
  rightThigh: string;
  rightShin: string;
  leftBicep: string;
  leftForearm: string;
  leftThigh: string;
  leftShin: string;
}

export type SelectionContextType={
  selection: SelectionType;
  setSelection: Dispatch<SetStateAction<SelectionType>>
}

export const defaultSelection: SelectionType = {
  fps: 12,
  time: 10,
  selected: "trunk",
  thickness: 10,
  running: false,
  background: "#CCCCCC",
  eyes: "black",
  trunk: "black",
  rightBicep: "black",
  rightForearm: "black",
  rightThigh: "black",
  rightShin: "black",
  leftBicep: "black",
  leftForearm: "black",
  leftThigh: "black",
  leftShin: "black"
};

export const SelectionContext = createContext<SelectionContextType>({
  selection: defaultSelection,
  setSelection: () => {},
});

export const SelectionProvider = ({ children }: { children: ReactNode }) => {
  const [selection, setSelection] = useState<SelectionType>(defaultSelection);
  return (
    <SelectionContext.Provider value={{ selection, setSelection }}>
      {children}
    </SelectionContext.Provider>
  );
};
