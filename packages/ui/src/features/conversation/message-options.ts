import { INPUT_LIMITS } from "@openbot/contracts/input-limits";

/**
 * The options a plain-text agent message offers, read from the list at the end of the message.
 * The agent already wrote the options as text; the chat draws them as buttons under the message,
 * so the reader taps one instead of typing it. The text stays as the agent wrote it.
 *
 * The match stays narrow on purpose: a list of steps is not a choice. A list counts only when it
 * sits at the end of the message, holds 2 to 5 short items, and the message asks a question next
 * to it, either after the list or right before it.
 */

const MAX_OPTIONS = INPUT_LIMITS.promptOptions;
const MAX_LABEL = INPUT_LIMITS.promptOptionLabel;

const NUMBERED_ITEM = /^(\d{1,2})[.)]\s+(.+)$/;
const BULLETED_ITEM = /^[-•]\s+(.+)$/;

function isOptionLine(line: string): boolean {
  return NUMBERED_ITEM.test(line) || BULLETED_ITEM.test(line);
}

/** The label of one list line, without Markdown emphasis at its edges. Null when it is no label. */
function cleanLabel(raw: string): string | null {
  const text = raw
    .trim()
    .replace(/^[*_]+/, "")
    .replace(/[*_]+$/, "")
    .trim();
  if (text.length === 0 || text.length > MAX_LABEL) return null;
  if (/https?:\/\/|www\./i.test(text) || text.startsWith("[")) return null;
  return text;
}

interface ParsedItem {
  label: string;
  /** The number of a numbered item, or null for a bulleted one. */
  number: number | null;
}

function parseItem(line: string): ParsedItem | null {
  const numbered = NUMBERED_ITEM.exec(line);
  if (numbered) {
    const label = cleanLabel(numbered[2] ?? "");
    if (label === null) return null;
    return { label, number: Number.parseInt(numbered[1] ?? "0", 10) };
  }
  const bulleted = BULLETED_ITEM.exec(line);
  if (bulleted) {
    const label = cleanLabel(bulleted[1] ?? "");
    if (label === null) return null;
    return { label, number: null };
  }
  return null;
}

/**
 * The option labels of `body`, or null when the message offers no choice. A code block stops the
 * match: a list inside code is an example, not a choice.
 */
export function extractMessageOptions(body: string): string[] | null {
  if (!body || body.includes("```")) return null;
  const lines = body.split("\n").map((line) => line.trim());
  while (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  if (lines.length < 2) return null;

  // A short question after the list, such as "Mana yang kamu pilih?".
  let end = lines.length;
  const trailing = lines[end - 1] ?? "";
  const hasTrailingQuestion = !isOptionLine(trailing) && trailing.endsWith("?") && trailing.length <= MAX_LABEL;
  if (hasTrailingQuestion) end -= 1;

  // The consecutive option lines that end the message. Blank lines between the list and the
  // question, or inside the list, do not break it.
  const items: ParsedItem[] = [];
  let listStart = end;
  for (let index = end - 1; index >= 0; index -= 1) {
    const line = lines[index] ?? "";
    if (line === "") continue;
    const parsed = parseItem(line);
    if (parsed === null) break;
    items.unshift(parsed);
    listStart = index;
  }
  if (items.length < 2 || items.length > MAX_OPTIONS) return null;

  // A numbered list counts 1, 2, 3 in order; a bulleted list has no numbers. A mix is no list.
  const numbered = items.some((item) => item.number !== null);
  const bulleted = items.some((item) => item.number === null);
  if (numbered && bulleted) return null;
  if (numbered && !items.every((item, index) => item.number === index + 1)) return null;

  const labels = items.map((item) => item.label);
  if (new Set(labels.map((label) => label.toLowerCase())).size !== labels.length) return null;

  // The message asks next to the list: after it, or right before it. A bare list of steps asks
  // nothing, so it draws no buttons.
  let before = "";
  for (let index = listStart - 1; index >= 0; index -= 1) {
    if ((lines[index] ?? "") !== "") {
      before = lines[index] ?? "";
      break;
    }
  }
  const asksBefore = before.endsWith("?") || before.endsWith(":");
  if (!hasTrailingQuestion && !asksBefore) return null;

  return labels;
}
