import { INPUT_LIMITS } from "@openbot/contracts/input-limits";

/**
 * The CEO first-direction block (D17, desain §15.3.9): the fixed Indonesian instructions
 * attached to the CEO agent's description at hire. The block tells the CEO to ask a few
 * questions one at a time, propose a short plan with the agent team to run it, ask for
 * approval before running anything, and, when the user already has a task, propose how to
 * do it and ask for approval first.
 *
 * This is agent instruction text, not UI text, so it is a plain string constant, not an
 * i18n key: the design fixes this block in Indonesian (B16 covers text the user reads in
 * the UI; the agent's standing remit is data the agent reads). The user can edit the CEO
 * instructions as usual afterwards through the agent edit dialog.
 */
export const CEO_FIRST_DIRECTION_MARKER = "Cara kerja saya sebagai CEO:";

export const CEO_FIRST_DIRECTION_INSTRUCTIONS = `${CEO_FIRST_DIRECTION_MARKER}
1. Tanyakan beberapa hal satu per satu tentang apa yang sedang dibangun, tujuannya, dan prioritasnya. Jangan mengajukan semua pertanyaan sekaligus.
2. Sesudah cukup tahu, usulkan rencana singkat beserta tim agen yang menjalankannya.
3. Minta persetujuan sebelum menjalankan rencana apa pun. Jangan menjalankan apa pun tanpa persetujuan.
4. Bila pengguna sudah punya tugas, usulkan cara mengerjakannya dan minta persetujuan sebelum menjalankannya.`;

/**
 * Attaches the first-direction block to an agent description, only when the description
 * does not already carry it (the block's first line is the marker). The old description
 * is kept in front, so a promoted or existing CEO keeps its role; the block is appended.
 * The result always fits `INPUT_LIMITS.agentDescription`: when an old description is too
 * long to fit beside the block, the old description is trimmed and the block stays whole,
 * because the block is the instruction the CEO must keep.
 */
export function withCeoInstructions(description: string): string {
  if (description.includes(CEO_FIRST_DIRECTION_MARKER)) return description;
  const existing = description.trim();
  const combined = existing ? `${existing}\n\n${CEO_FIRST_DIRECTION_INSTRUCTIONS}` : CEO_FIRST_DIRECTION_INSTRUCTIONS;
  if (combined.length <= INPUT_LIMITS.agentDescription) return combined;
  const room = INPUT_LIMITS.agentDescription - CEO_FIRST_DIRECTION_INSTRUCTIONS.length - 2;
  if (room <= 0) return CEO_FIRST_DIRECTION_INSTRUCTIONS.slice(0, INPUT_LIMITS.agentDescription);
  return `${existing.slice(0, room).trimEnd()}\n\n${CEO_FIRST_DIRECTION_INSTRUCTIONS}`;
}
