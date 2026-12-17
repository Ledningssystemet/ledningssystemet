import React from "react";
import { badgeTone } from "../helpers/tones";
import type { BadgeTone } from "../helpers/types";

type Props = {
  value: string;
  colors?: Record<string, BadgeTone>;
};

export function StatusBadge({ value, colors }: Props) {
  if (!value) return null;
  const tone = colors && Object.prototype.hasOwnProperty.call(colors, value) ? colors[value] : "secondary";
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${badgeTone[tone]}`}>{value}</span>;
}
