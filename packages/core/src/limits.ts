import {
  AI_PRICE_PENCE_PER_MILLION_TOKENS,
  PLANS,
  WARNING_RATIO,
  type Tier,
} from "./plans.ts";

export type Usage = {
  voiceSeconds: number;
  vaultQuestions: number;
};

export type LimitReason =
  | "note_too_long"
  | "voice_book_limit"
  | "voice_minutes_limit"
  | "vault_questions_limit"
  | "ai_budget_reached";

export type Decision =
  { allowed: true; warn: boolean } | { allowed: false; reason: LimitReason };

const allow = (warn: boolean) =>
  ({ allowed: true, warn }) as const satisfies Decision;

const deny = (reason: LimitReason) =>
  ({ allowed: false, reason }) as const satisfies Decision;

const reaches = (used: number, limit: number) =>
  Number.isFinite(limit) && used >= limit * WARNING_RATIO;

export const mayTranscribe = (input: {
  tier: Tier;
  usage: Usage;
  noteSeconds: number;
  booksWithVoice: number;
  bookAlreadyHasVoice: boolean;
}) => {
  const plan = PLANS[input.tier];
  if (input.noteSeconds > plan.longestNoteSeconds) {
    return deny("note_too_long");
  }
  if (!input.bookAlreadyHasVoice && input.booksWithVoice >= plan.voiceBooks) {
    return deny("voice_book_limit");
  }
  const after = input.usage.voiceSeconds + input.noteSeconds;
  if (after > plan.voiceSecondsPerMonth) {
    return deny("voice_minutes_limit");
  }
  return allow(reaches(after, plan.voiceSecondsPerMonth));
};

export const mayAskVault = (input: { tier: Tier; usage: Usage }) => {
  const limit = PLANS[input.tier].vaultQuestionsPerMonth;
  if (input.usage.vaultQuestions >= limit) {
    return deny("vault_questions_limit");
  }
  return allow(reaches(input.usage.vaultQuestions + 1, limit));
};

export const maySummarize = (tier: Tier) => PLANS[tier].bookSummary;

export type AiUsage = { aiInputTokens: number; aiOutputTokens: number };

export const aiSpendPence = (usage: AiUsage) =>
  (usage.aiInputTokens * AI_PRICE_PENCE_PER_MILLION_TOKENS.input +
    usage.aiOutputTokens * AI_PRICE_PENCE_PER_MILLION_TOKENS.output) /
  1_000_000;

export const mayUseAi = (input: { tier: Tier; usage: AiUsage }) => {
  const budget = PLANS[input.tier].aiBudgetPence;
  const spent = aiSpendPence(input.usage);
  if (spent >= budget) {
    return deny("ai_budget_reached");
  }
  return allow(reaches(spent, budget));
};
