"use client";

import { useState } from "react";
import { Toggle } from "../Toggle/toggle";
import { Menu } from "../Menu/menu";

// Mantiene el estado compartido entre el Toggle y el Menu: al cambiar el
// Toggle se invierte el orden de las columnas (config / canvas) del Menu.
export const Stage = () => {
  const [swapped, setSwapped] = useState(false);

  return (
    <>
      <Toggle checked={swapped} onChange={setSwapped} />
      <Menu swapped={swapped} />
    </>
  );
};
