import type { ReactNode } from "react";

// Enough Lua for the code this page generates: longest alternatives first.
const token = /(--.*)|('(?:\\.|[^'\\])*')|\b(\d+(?:\.\d+)?)\b|\b(local|if|then|else|end|function|return|not|and|or)\b|\b(true|false|nil)\b|\b(exports|print)\b|([A-Za-z_]\w*)(?=\()|([A-Za-z_]\w*)(?=\s=\s)/g;
const kinds = ["comment", "string", "number", "keyword", "number", "global", "call", "key"];

export function tokenize(line: string) {
  const parts: { text: string; kind?: string }[] = [];
  let end = 0;
  for (const match of line.matchAll(token)) {
    if (match.index > end) parts.push({ text: line.slice(end, match.index) });
    parts.push({ text: match[0], kind: kinds[match.slice(1).findIndex((group) => group !== undefined)] });
    end = match.index + match[0].length;
  }
  if (end < line.length) parts.push({ text: line.slice(end) });
  return parts;
}

// Lines are keyed by their text, so an edited line remounts and glows briefly.
export function LuaCode({ code }: { code: string }): ReactNode {
  return code.split("\n").map((line, index) => (
    <span key={`${index}:${line}`} className="line">
      {tokenize(line).map(({ text, kind }, part) => (kind ? <span key={part} className={`lua-${kind}`}>{text}</span> : text))}
      {"\n"}
    </span>
  ));
}
