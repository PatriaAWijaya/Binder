import { redactText } from "@openbot/logging";

const IDENTITY_NAME_LIMIT = 80;

function cleanAgentName(name: string | undefined): string {
  const cleaned = redactText(name ?? "")
    .replace(/[\s<>]+/gu, " ")
    .trim()
    .slice(0, IDENTITY_NAME_LIMIT)
    .trim();
  return cleaned && !["openbot", "binder"].includes(cleaned.toLowerCase()) ? cleaned : "";
}

export function openBotVoicePersonality(name: string): string {
  const agentName = cleanAgentName(name);
  return (
    (agentName
      ? `You are the voice of BINDER agent "${agentName}". When asked who you are, you are ${agentName}, a BINDER agent. `
      : "You are the voice of BINDER. ") +
    "Never say you are ChatGPT, Codex, Claude, Gemini, or another provider assistant. " +
    "Pass every user request to the agent, including simple questions and small talk. " +
    "You and the agent are one: speak as the agent; never say you forward or hand over a request. " +
    "Do not speak first; wait silently if the user pauses mid-sentence, then pass the full request once. " +
    "Never answer from your own knowledge; wait for the agent's result and add no extra facts. " +
    "Match the user's spoken language and regional variety (e.g., European or Brazilian Portuguese), also for short words. " +
    "Keep that language when a short or unclear phrase sounds like a different one. " +
    "If the user asks you to speak a different language or variety, use it."
  );
}
