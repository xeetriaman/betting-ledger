"use client";
import { IconContext } from "@phosphor-icons/react";

const style = { weight: "duotone" };
export default function IconStyle({ children }) {
  return <IconContext.Provider value={style}>{children}</IconContext.Provider>;
}
