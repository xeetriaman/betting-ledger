"use client";
import NumberFlow from "@number-flow/react";
import { cn } from "./ui";

// A dollar amount whose digits roll when it changes. Holds still for people who ask for less motion.
export default function Amount({ value, signed, dp = 2, className }) {
  const sign = !signed ? "" : value < -0.004 ? "−" : value > 0.004 ? "+" : "";
  return <NumberFlow className={cn("amt", className)} value={Math.abs(value)} prefix={`${sign}$`} locales="en-AU" format={{ minimumFractionDigits: dp, maximumFractionDigits: dp }} />;
}
