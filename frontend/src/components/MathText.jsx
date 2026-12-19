import React from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

const MATH_PATTERN =
  /(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$[^$\n]+\$)/g;

function renderSegment(segment, index) {
  let expression;
  let displayMode = false;

  if (segment.startsWith("$$") && segment.endsWith("$$")) {
    expression = segment.slice(2, -2);
    displayMode = true;
  } else if (segment.startsWith("\\[") && segment.endsWith("\\]")) {
    expression = segment.slice(2, -2);
    displayMode = true;
  } else if (segment.startsWith("\\(") && segment.endsWith("\\)")) {
    expression = segment.slice(2, -2);
  } else if (segment.startsWith("$") && segment.endsWith("$")) {
    expression = segment.slice(1, -1);
  } else {
    return segment;
  }

  try {
    const html = katex.renderToString(expression, {
      displayMode,
      throwOnError: false,
      strict: "warn",
      trust: false,
    });

    return displayMode ? (
      <div
        key={index}
        className="my-2 max-w-full overflow-x-auto"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    ) : (
      <span
        key={index}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  } catch {
    return segment;
  }
}

export default function MathText({ text, className = "" }) {
  const source = String(text ?? "");
  const parts = source.split(MATH_PATTERN);

  return (
    <>
      {parts.map((part, index) =>
        (part.startsWith("$$") || part.startsWith("$") || part.startsWith("\\[") || part.startsWith("\\("))
          ? renderSegment(part, index)
          : part
      )}
    </>
  );
}
