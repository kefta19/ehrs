"use client";

import { useEffect, useId, useRef, useState } from "react";

interface ExpandableDescriptionProps {
  text: string;
  emptyFallback?: string;
  textClassName?: string;
  buttonClassName?: string;
}

/**
 * Renders a listing description clamped to 3 lines with a "Show more" / "Show less"
 * toggle whenever the text exceeds 3 lines.
 */
export function ExpandableDescription({
  text,
  emptyFallback = "No description was provided for this listing.",
  textClassName = "",
  buttonClassName = "",
}: ExpandableDescriptionProps) {
  const displayText = text.trim().length > 0 ? text : emptyFallback;
  const contentId = useId();
  const paragraphRef = useRef<HTMLParagraphElement>(null);
  const [expandedText, setExpandedText] = useState<string | null>(null);
  const [hasOverflow, setHasOverflow] = useState(false);
  const isExpanded = expandedText === displayText;

  useEffect(() => {
    const paragraph = paragraphRef.current;
    if (!paragraph) return;

    const measure = () => {
      const computed = window.getComputedStyle(paragraph);
      const parsedLineHeight = Number.parseFloat(computed.lineHeight);
      const parsedFontSize = Number.parseFloat(computed.fontSize) || 14;
      const lineHeight = Number.isFinite(parsedLineHeight)
        ? parsedLineHeight
        : parsedFontSize * 1.5;

      const overflowsThreeLines = paragraph.scrollHeight > lineHeight * 3 + 2;
      setHasOverflow(overflowsThreeLines);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(paragraph);

    let active = true;
    if (typeof document !== "undefined" && "fonts" in document) {
      document.fonts.ready.then(() => {
        if (active) measure();
      });
    }

    return () => {
      active = false;
      observer.disconnect();
    };
  }, [displayText]);

  return (
    <div>
      <p
        id={contentId}
        ref={paragraphRef}
        className={`${textClassName} ${isExpanded ? "" : "line-clamp-3"}`.trim()}
      >
        {displayText}
      </p>
      {hasOverflow && (
        <button
          type="button"
          onClick={() =>
            setExpandedText((current) =>
              current === displayText ? null : displayText,
            )
          }
          aria-expanded={isExpanded}
          aria-controls={contentId}
          className={
            buttonClassName ||
            "mt-2 inline-flex items-center text-xs font-bold text-blue-700 hover:text-blue-800 hover:underline dark:text-blue-400 dark:hover:text-blue-300"
          }
        >
          {isExpanded ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}
