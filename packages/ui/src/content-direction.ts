/** A letter of a right-to-left script: Hebrew, Arabic, Syriac, Thaana, N'Ko and their presentation forms. */
const RTL_LETTER = /[֐-ࣿיִ-﷿ﹰ-ﻼ\u{10800}-\u{10fff}\u{1e800}-\u{1efff}]/u;
const LETTER = /\p{L}/u;
const NON_PROSE = /@\[[^\]\r\n]*\]\([^)\r\n]*\)|`[^`\n]*`|https?:\/\/\S+/gu;

/**
 * The base direction of user text from its first letter, as `dir="auto"` finds it. Use it for an
 * element that holds blocks with their own `dir`, such as a list or a table: `dir="auto"` skips
 * those descendants. Undefined, for text with no letter, keeps the inherited direction.
 */
export function textDirection(text: string): "ltr" | "rtl" | undefined {
  const letter = LETTER.exec(text)?.[0];
  if (!letter) return undefined;
  return RTL_LETTER.test(letter) ? "rtl" : "ltr";
}

/** The direction of the first of `texts` that has a letter, such as the cells of a table in reading order. */
export function firstTextDirection(texts: Iterable<string>): "ltr" | "rtl" | undefined {
  for (const text of texts) {
    const direction = textDirection(text);
    if (direction) return direction;
  }
  return undefined;
}

const LABEL_END = /[:：]$/u;

function latinFirstLineReadsRightToLeft(line: string): boolean {
  let rightToLeftWords = 0;
  let latinWords = 0;
  for (const word of line.split(/\s+/u)) {
    const direction = textDirection(word);
    if (direction === "rtl") rightToLeftWords += 1;
    else if (direction === "ltr") {
      if (rightToLeftWords === 0 && LABEL_END.test(word)) return false;
      latinWords += 1;
    }
  }
  return rightToLeftWords > latinWords;
}

const SYMBOL = /\p{So}/u;

function startsWithSymbol(line: string): boolean {
  const firstLetter = LETTER.exec(line);
  return firstLetter !== null && SYMBOL.test(line.slice(0, firstLetter.index));
}

export function blockDirectionOverride(text: string): "rtl" | undefined {
  let needsOverride = false;
  for (const line of text.split("\n")) {
    const direction = textDirection(line);
    if (direction === "rtl" && startsWithSymbol(line)) needsOverride = true;
    if (direction !== "ltr") continue;
    if (!latinFirstLineReadsRightToLeft(line)) return undefined;
    needsOverride = true;
  }
  return needsOverride ? "rtl" : undefined;
}

function proseLine(line: string): string | undefined {
  const prose = line.replace(NON_PROSE, " ");
  return textDirection(prose) || !textDirection(line) ? prose : undefined;
}

export function plainTextDirectionOverride(text: string): "rtl" | undefined {
  const lines = text.split("\n").map(proseLine);
  if (!lines.every((line): line is string => line !== undefined)) return undefined;
  return blockDirectionOverride(lines.join("\n"));
}

export function hasRightToLeftLetter(text: string): boolean {
  for (const character of text) if (LETTER.test(character) && RTL_LETTER.test(character)) return true;
  return false;
}
