"use client";

import React, { useMemo } from "react";
import katex from "katex";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderInlineFormatting(input: string): string {
  if (!input) return "";

  const tokens: { placeholder: string; html: string }[] = [];
  let text = input;

  // 1. Display math $$...$$
  text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, math) => {
    const key = `@@MATH_BLOCK_${tokens.length}@@`;
    try {
      const html = katex.renderToString(math.trim(), {
        displayMode: true,
        throwOnError: false,
      });
      tokens.push({ placeholder: key, html });
    } catch {
      tokens.push({ placeholder: key, html: escapeHtml(math) });
    }
    return key;
  });

  // 2. Inline math $...$
  text = text.replace(/\$([^\n$]+?)\$/g, (_, math) => {
    const key = `@@MATH_INLINE_${tokens.length}@@`;
    try {
      const html = katex.renderToString(math.trim(), {
        displayMode: false,
        throwOnError: false,
      });
      tokens.push({ placeholder: key, html });
    } catch {
      tokens.push({ placeholder: key, html: escapeHtml(math) });
    }
    return key;
  });

  // 3. Escape remaining HTML
  let safe = escapeHtml(text);

  // 4. Inline markdown: bold, underline (__word__), italic, inline code
  safe = safe.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  safe = safe.replace(
    /__([^_]+)__/g,
    '<u class="underline decoration-2 underline-offset-2 font-semibold">$1</u>'
  );
  safe = safe.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  safe = safe.replace(
    /`([^`]+)`/g,
    '<code class="px-1.5 py-0.5 rounded bg-slate-100 text-indigo-700 text-[0.9em] font-mono">$1</code>'
  );

  // 5. Restore KaTeX tokens
  for (const t of tokens) {
    safe = safe.replace(t.placeholder, t.html);
  }

  return safe;
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|")) return false;
  return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(trimmed);
}

function parseTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
  return trimmed.split("|").map((cell) => cell.trim());
}

function renderFormattedText(input: string): string {
  if (!input) return "";

  const lines = input.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    // Detect Markdown table: current line has pipes AND next line is separator |---|---|
    if (
      i + 1 < lines.length &&
      lines[i].includes("|") &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = parseTableRow(lines[i]);
      i += 2; // skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|")) {
        rows.push(parseTableRow(lines[i]));
        i += 1;
      }

      const thead = headers
        .map(
          (h) =>
            `<th class="px-3 py-2 text-left text-xs font-extrabold text-slate-700 bg-slate-100 border border-slate-200">${renderInlineFormatting(
              h
            )}</th>`
        )
        .join("");

      const tbody = rows
        .map(
          (row) =>
            `<tr class="odd:bg-white even:bg-slate-50/70">${row
              .map(
                (cell) =>
                  `<td class="px-3 py-2 text-xs sm:text-sm text-slate-800 border border-slate-200 align-top">${renderInlineFormatting(
                    cell
                  )}</td>`
              )
              .join("")}</tr>`
        )
        .join("");

      out.push(
        `<div class="my-3 overflow-x-auto rounded-xl border border-slate-200"><table class="w-full border-collapse">${
          thead ? `<thead><tr>${thead}</tr></thead>` : ""
        }<tbody>${tbody}</tbody></table></div>`
      );
      continue;
    }

    // Horizontal rule --- or ***
    const line = lines[i];
    const trimmed = line.trim();
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      out.push('<hr class="my-3 border-slate-200" />');
      i += 1;
      continue;
    }

    // Markdown headings #, ##, ###, ####
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const sizeClass =
        level === 1
          ? "text-lg font-extrabold mt-3 mb-1.5"
          : level === 2
          ? "text-base font-extrabold mt-3 mb-1"
          : "text-sm font-extrabold mt-2.5 mb-1";
      out.push(
        `<div class="${sizeClass} text-slate-900">${renderInlineFormatting(
          headingMatch[2]
        )}</div>`
      );
      i += 1;
      continue;
    }

    // Bullet list item (- ... or * ...)
    const bulletMatch = line.match(/^\s*[-*•]\s+(.+)$/);
    if (bulletMatch) {
      out.push(
        `<div class="flex items-start gap-2 pl-1 my-0.5"><span class="text-indigo-500 font-bold leading-relaxed">•</span><span class="flex-1">${renderInlineFormatting(
          bulletMatch[1]
        )}</span></div>`
      );
      i += 1;
      continue;
    }

    // Normal line
    if (trimmed === "") {
      out.push('<div class="h-2"></div>');
    } else {
      out.push(`<div>${renderInlineFormatting(line)}</div>`);
    }
    i += 1;
  }

  return out.join("");
}

export function MathText({
  content,
  className = "",
}: {
  content: string;
  className?: string;
}) {
  const html = useMemo(() => renderFormattedText(content), [content]);
  return (
    <div
      className={`leading-relaxed break-words ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
