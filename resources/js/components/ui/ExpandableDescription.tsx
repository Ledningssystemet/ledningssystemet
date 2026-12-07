import React, { useEffect, useRef, useState } from "react";
import { t } from "../../lib/i18n";

export function ExpandableDescription({ text, className = "" }: { text: React.ReactNode; className?: string }) {
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || expanded) return;
    const measure = () => setOverflowing(element.scrollHeight > element.clientHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text, expanded]);

  return (
    <div>
      <p
        ref={ref}
        className={`whitespace-pre-wrap [overflow-wrap:anywhere] ${expanded ? "" : "line-clamp-2"} ${className}`}
      >
        {text}
      </p>
      {(overflowing || expanded) && (
        <button
          type="button"
          className="mt-1 cursor-pointer border-0 bg-transparent p-0 text-xs text-primary underline decoration-dotted hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
        >
          {expanded ? t("Show less") : t("Show more")}
        </button>
      )}
    </div>
  );
}
