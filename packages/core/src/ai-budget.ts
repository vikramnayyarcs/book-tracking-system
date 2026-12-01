import type { Sql } from "./api/db.ts";
import type { AiUsage } from "./limits.ts";
import type { TextUsage } from "./ai/types.ts";

export const loadAiUsage = async (sql: Sql) => {
  const rows = await sql<{ input: string; output: string }[]>`
    select
      coalesce((select ai_input_tokens from app.usage
        where month = date_trunc('month', now() at time zone 'UTC')::date), 0)::text
        as input,
      coalesce((select ai_output_tokens from app.usage
        where month = date_trunc('month', now() at time zone 'UTC')::date), 0)::text
        as output
  `;
  return {
    aiInputTokens: Number(rows[0]?.input ?? 0),
    aiOutputTokens: Number(rows[0]?.output ?? 0),
  } satisfies AiUsage;
};

export const recordAiUsage = async (sql: Sql, usage: TextUsage) => {
  await sql`
    select app.record_usage(
      0, 0, ${usage.inputTokens}::bigint, ${usage.outputTokens}::bigint
    )
  `;
};
