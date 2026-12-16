import React, { useEffect, useRef } from "react";
import { translate } from "../helpers/translate";

type Props = {
  id: string;
  accept?: string;
  value: File | null;
  onChange: (file: File | null) => void;
  className: string;
};

export function FileInput({ id, accept, value, onChange, className }: Props) {
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!value && input.current) input.current.value = "";
  }, [value]);

  return (
    <div>
      <input
        ref={input}
        id={id}
        type="file"
        accept={accept}
        className={className}
        onChange={(event) => onChange(event.currentTarget.files?.[0] ?? null)}
      />
      {value && <p className="mt-1 text-xs text-muted-foreground">{translate("Selected file: {name}", { name: value.name })}</p>}
    </div>
  );
}
