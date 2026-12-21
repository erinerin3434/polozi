const KNOWN = [
  "premium_required", "daily_limit_reached", "session_not_found", "exam_time_over", "exam_closed",
  "no_active_exam_config", "not_enough_questions", "rate_limited", "invalid_answer", "question_not_found",
  "scenario_not_found", "not_allowed", "invalid_category", "not_authenticated",
] as const;
export type ErrorCode = (typeof KNOWN)[number] | "generic";

export function errorCode(err: { message?: string } | null | undefined): ErrorCode {
  const m = err?.message ?? "";
  return KNOWN.find((k) => m.includes(k)) ?? "generic";
}
