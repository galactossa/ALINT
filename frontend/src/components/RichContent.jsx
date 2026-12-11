import { useEffect, useMemo, useRef } from "react";
import DOMPurify from "dompurify";
import { marked } from "marked";
import renderMathInElement from "katex/contrib/auto-render";

marked.setOptions({ breaks: true, gfm: true });

export default function RichContent({ content = "", className = "" }) {
  const containerRef = useRef(null);
  const safeHtml = useMemo(
    () => DOMPurify.sanitize(marked.parse(content || "")),
    [content],
  );

  useEffect(() => {
    if (!containerRef.current) return;
    renderMathInElement(containerRef.current, {
      delimiters: [
        { left: "$$", right: "$$", display: true },
        { left: "\\[", right: "\\]", display: true },
        { left: "\\(", right: "\\)", display: false },
        { left: "$", right: "$", display: false },
      ],
      throwOnError: false,
    });
  }, [safeHtml]);

  return (
    <div
      ref={containerRef}
      className={`math-content text-sm leading-7 text-slate-600 dark:text-slate-300 ${className}`}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
}
