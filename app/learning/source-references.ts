import type { Pair, Source } from "./types.ts";

/** Keep the original filename in the catalogue even for ambiguously named uploads. */
export function sourceTitle(source: Source): Pair {
  return source.label ?? { en: source.title, it: source.title };
}

export function sourcePageLabel(source: Source): Pair {
  if (source.pagination?.basis === "rendered-document") {
    return { en: "Rendered document pages", it: "Pagine del documento renderizzato" };
  }
  return source.path.toLowerCase().endsWith(".pptx")
    ? { en: "Slides", it: "Diapositive" }
    : { en: "PDF pages", it: "Pagine PDF" };
}
