"use client";

import { useContext, useState } from "react";
import { SelectionContext } from "@context/selection.context";
import { Toggle } from "../Toggle/toggle";
import { Menu } from "../Menu/menu";

// Mantiene el estado compartido entre el Toggle y el Menu: al cambiar el
// Toggle se invierte el orden de las columnas (config / canvas) del Menu.
export const Stage = () => {
  const [swapped, setSwapped] = useState(false);
  const { selection } = useContext(SelectionContext);

  return (
    <>
      {!selection.running && (
        <Toggle checked={swapped} onChange={setSwapped} />
      )}
      <Menu swapped={swapped} />
    </>
  );
};
