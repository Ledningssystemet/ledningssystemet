import React, { useEffect, useRef, useState } from "react";
import { t } from "../../../lib/i18n";

export function ExpandableDescription({ text, className = "" }: { text: string; className?: string }) {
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
      <p ref={ref} className={`ce-description ${expanded ? "" : "ce-description-collapsed"} ${className}`}>
        {text}
      </p>
      {(overflowing || expanded) && (
        <button type="button" className="ce-description-button" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
          {expanded ? t("Show less") : t("Show more")}
        </button>
      )}
    </div>
  );
}
