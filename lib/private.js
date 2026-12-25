"use client";
import { useCallback, useEffect, useState } from "react";

// Private mode blurs every amount (see .private in globals.css). Remembered on this device.
const KEY = "ledger.private";

export function usePrivate() {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(document.documentElement.classList.contains("private")), []);
  const toggle = useCallback(() => {
    const next = document.documentElement.classList.toggle("private");
    try { localStorage.setItem(KEY, next ? "1" : "0"); } catch {}
    setOn(next);
  }, []);
  return [on, toggle];
}
