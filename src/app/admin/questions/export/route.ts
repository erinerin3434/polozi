import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getProfile, hasRole } from "@/lib/data/session";
import { toCsv } from "@/lib/admin/csv";
import { MAX_ANSWERS, QUESTION_CSV_COLUMNS } from "@/lib/admin/question-csv";

export async function GET(req: NextRequest) {
  const profile = await getProfile();
  if (!profile || profile.is_disabled || !hasRole(profile.role, "editor")) return new NextResponse("Not found", { status: 404 });
  const sp = req.nextUrl.searchParams;
  if (sp.get("template")) {
    return new NextResponse(toCsv([[...QUESTION_CSV_COLUMNS]]), {
      headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="polozi-questions-template.csv"' },
    });
  }
  const supabase = await createClient();
  let q = supabase.from("questions").select(
    "id,difficulty,multiple_correct,points,is_free,origin,source_reference,last_verified_at,image_path,status,review_status,categories(slug)," +
    "question_translations(locale,prompt,explanation),answers(position,is_correct,answer_translations(locale,text))",
  ).order("created_at").limit(5000);
  if (sp.get("category")) q = q.eq("category_id", sp.get("category")!);
  if (sp.get("status")) q = q.eq("status", sp.get("status")!);
  if (sp.get("review")) q = q.eq("review_status", sp.get("review")!);
  if (sp.get("origin") === "dev") q = q.eq("is_dev_seed", true);
  else if (sp.get("origin")) q = q.eq("origin", sp.get("origin")!);
  const { data, error } = await q;
  if (error) return new NextResponse(error.message, { status: 500 });

  type Row = {
    id: string; difficulty: number; multiple_correct: boolean; points: number; is_free: boolean; origin: string; source_reference: string | null;
    last_verified_at: string | null; image_path: string | null; status: string; review_status: string; categories: { slug: string } | null;
    question_translations: { locale: string; prompt: string; explanation: string }[];
    answers: { position: number; is_correct: boolean; answer_translations: { locale: string; text: string }[] }[];
  };
  const rows = (data as unknown as Row[]).map((r) => {
    const t = (l: string) => r.question_translations.find((x) => x.locale === l);
    const answers = [...r.answers].sort((a, b) => a.position - b.position);
    const rec: Record<string, unknown> = {
      id: r.id, category_slug: r.categories?.slug, difficulty: r.difficulty, multiple_correct: r.multiple_correct, points: r.points,
      is_free: r.is_free, origin: r.origin, source_reference: r.source_reference, last_verified_at: r.last_verified_at, image_path: r.image_path,
      status: r.status, review_status: r.review_status,
      correct: answers.map((a, i) => (a.is_correct ? i + 1 : null)).filter(Boolean).join(";"),
    };
    for (const l of ["mk", "sq", "en"]) {
      rec[`prompt_${l}`] = t(l)?.prompt ?? "";
      rec[`explanation_${l}`] = t(l)?.explanation ?? "";
      answers.slice(0, MAX_ANSWERS).forEach((a, i) => { rec[`answer${i + 1}_${l}`] = a.answer_translations.find((x) => x.locale === l)?.text ?? ""; });
    }
    return QUESTION_CSV_COLUMNS.map((c) => rec[c] ?? "");
  });
  const body = toCsv([[...QUESTION_CSV_COLUMNS], ...rows]);
  return new NextResponse(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="polozi-questions-${new Date().toISOString().slice(0, 10)}.csv"`,
      "cache-control": "no-store",
    },
  });
}
