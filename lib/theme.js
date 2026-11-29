"use client";
import { useCallback, useEffect, useState } from "react";

const KEY = "ledger.theme";

function apply(t) {
  const dark = t === "dark" || (t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  return dark;
}

export function useTheme() {
  const [theme, setThemeState] = useState("system");
  const [dark, setDark] = useState(false);
  useEffect(() => {
    let t = "system";
    try { t = localStorage.getItem(KEY) || "system"; } catch {}
    setThemeState(t); setDark(apply(t));
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => { let cur = "system"; try { cur = localStorage.getItem(KEY) || "system"; } catch {} if (cur === "system") setDark(apply("system")); };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const setTheme = useCallback((t) => { try { localStorage.setItem(KEY, t); } catch {} setThemeState(t); setDark(apply(t)); }, []);
  return { theme, dark, setTheme };
}
