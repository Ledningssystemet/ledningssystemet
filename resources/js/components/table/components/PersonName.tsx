import React from "react";

type Props = {
  name: string;
  avatar?: boolean;
};

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "";
  const letters = words.length > 1
    ? [Array.from(words[0])[0], Array.from(words[words.length - 1])[0]]
    : Array.from(words[0]).slice(0, 2);
  return letters.join("").toLocaleUpperCase();
}

export function PersonName({ name, avatar = true }: Props) {
  const displayName = name.trim();
  if (!displayName) return null;

  return (
    <span className="inline-flex items-center gap-2">
      {avatar && <span aria-hidden="true" data-csv-exclude="" className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cyan-700 text-[10px] font-semibold text-white">
        {initials(displayName)}
      </span>}
      <span>{displayName}</span>
    </span>
  );
}
