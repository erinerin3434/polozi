import { z } from "zod";

export const MAX_ANSWERS = 6;
const LOCALES = ["mk", "sq", "en"] as const;

/** Column order for export & the import template. */
export const QUESTION_CSV_COLUMNS = [
  "id", "category_slug", "difficulty", "multiple_correct", "points", "is_free", "origin", "source_reference", "last_verified_at",
  "image_path", "status", "review_status",
  ...LOCALES.flatMap((l) => [`prompt_${l}`, `explanation_${l}`]),
  ...Array.from({ length: MAX_ANSWERS }, (_, i) => LOCALES.map((l) => `answer${i + 1}_${l}`)).flat(),
  "correct",
] as const;

export interface QuestionPayload {
  id?: string;
  category_id: string;
  difficulty: number;
  multiple_correct: boolean;
  points: number;
  image_path: string | null;
  origin: "original" | "official_published" | "licensed";
  source_id?: string | null;
  source_reference: string | null;
  last_verified_at: string | null;
  is_free: boolean;
  status: "draft" | "published" | "archived";
  translations: Record<(typeof LOCALES)[number], { prompt: string; explanation: string }>;
  answers: { id?: string; is_correct: boolean; text: Record<(typeof LOCALES)[number], string> }[];
}

const bool = (v: string) => /^(1|true|yes|da|po)$/i.test(v.trim());

const rowSchema = z.object({
  category_slug: z.string().min(1, "category_slug is required"),
  difficulty: z.string().optional(),
  origin: z.enum(["original", "official_published", "licensed"]).or(z.literal("")).optional(),
  last_verified_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "last_verified_at must be YYYY-MM-DD").or(z.literal("")).optional(),
  prompt_mk: z.string().min(3, "prompt_mk is required"),
  correct: z.string().regex(/^\s*\d+(\s*[;|]\s*\d+)*\s*$/, "correct must list answer numbers, e.g. 1 or 1;3"),
});

/**
 * Convert a CSV row into a save payload. Imported questions always land as drafts:
 * they must go through review before they can be published.
 */
export function rowToPayload(row: Record<string, string>, categoryIdBySlug: Map<string, string>):
  { ok: true; payload: QuestionPayload } | { ok: false; error: string } {
  const parsed = rowSchema.safeParse(row);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "invalid row" };
  const categoryId = categoryIdBySlug.get(row.category_slug);
  if (!categoryId) return { ok: false, error: `unknown category_slug "${row.category_slug}"` };
  const correct = new Set(row.correct.split(/[;|]/).map((s) => Number(s.trim())));
  const answers: QuestionPayload["answers"] = [];
  for (let i = 1; i <= MAX_ANSWERS; i++) {
    const text = { mk: row[`answer${i}_mk`] ?? "", sq: row[`answer${i}_sq`] ?? "", en: row[`answer${i}_en`] ?? "" };
    if (!text.mk && !text.sq && !text.en) continue;
    if (!text.mk) return { ok: false, error: `answer${i}_mk is required when answer ${i} is present` };
    answers.push({ is_correct: correct.has(i), text });
  }
  if (answers.length < 2) return { ok: false, error: "at least 2 answers are required" };
  for (const n of correct) if (n < 1 || n > answers.length) return { ok: false, error: `correct refers to missing answer ${n}` };
  const difficulty = Math.min(3, Math.max(1, Number(row.difficulty) || 2));
  return {
    ok: true,
    payload: {
      id: /^[0-9a-f-]{36}$/i.test(row.id ?? "") ? row.id : undefined,
      category_id: categoryId,
      difficulty,
      multiple_correct: correct.size > 1 || bool(row.multiple_correct ?? ""),
      points: Math.min(10, Math.max(1, Number(row.points) || 1)),
      image_path: row.image_path || null,
      origin: (row.origin || "original") as QuestionPayload["origin"],
      source_reference: row.source_reference || null,
      last_verified_at: row.last_verified_at || null,
      is_free: bool(row.is_free ?? ""),
      status: "draft",
      translations: {
        mk: { prompt: row.prompt_mk, explanation: row.explanation_mk ?? "" },
        sq: { prompt: row.prompt_sq ?? "", explanation: row.explanation_sq ?? "" },
        en: { prompt: row.prompt_en ?? "", explanation: row.explanation_en ?? "" },
      },
      answers,
    },
  };
}

/** Blank question for the editor. */
export function emptyQuestion(categoryId: string): QuestionPayload {
  return {
    category_id: categoryId, difficulty: 2, multiple_correct: false, points: 1, image_path: null, origin: "original",
    source_reference: null, last_verified_at: null, is_free: false, status: "draft",
    translations: { mk: { prompt: "", explanation: "" }, sq: { prompt: "", explanation: "" }, en: { prompt: "", explanation: "" } },
    answers: [{ is_correct: true, text: { mk: "", sq: "", en: "" } }, { is_correct: false, text: { mk: "", sq: "", en: "" } }],
  };
}

