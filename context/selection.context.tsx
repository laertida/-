"use client";
import {
  createContext,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";


export type SelectionType = {
  fps: number;
  time: number;
  thickness: number;
  selected: "none" | "eyes" | "trunk" | "rightBicep" | "rightForearm" | "rightTigh" | "rightShin" | "rightBicep" | "leftForearm" | "leftTigh" | "leftShin"; 
  background: string; 
  eyes: string;
  trunk: string;
  rightBicep: string;
  rightForearm: string;
  rightTigh: string;
  rightShin: string;
  leftBicep: string;
  leftForearm: string;
  leftTigh: string;
  leftShin: string;
}

export type SelectionContextType={
  selection: SelectionType;
  setSelection: Dispatch<SetStateAction<SelectionType>>
}

export const defaultSelection: SelectionType = {
  fps: 10,
  time: 10,
  selected: "none",
  thickness: 10,
  background: "black",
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
