export interface QAnswer { id: string; text: string }
export interface QPayload {
  id: string; category_id: string; multiple_correct: boolean; points: number; image_path: string | null;
  origin: "official_published" | "licensed" | "original"; prompt: string; answers: QAnswer[];
}
export interface QSolution { correct_answer_ids: string[]; explanation: string; source_reference: string | null }
export interface PracticeResult extends QSolution { is_correct: boolean; selected_answer_ids: string[]; remaining_today?: number | null }

export interface ExamQuestion extends QPayload, Partial<QSolution> {
  selected_answer_ids: string[]; flagged: boolean; is_correct?: boolean;
}
export interface ExamSession {
  id: string; status: "in_progress" | "submitted" | "expired";
  config: { name: string; question_count: number; time_limit_minutes: number; pass_percent: number; is_official_verified: boolean; source_reference: string | null };
  started_at: string; expires_at: string; submitted_at: string | null; server_now: string;
  score_points: number | null; max_points: number | null; score_percent: number | null; passed: boolean | null;
  questions: ExamQuestion[];
}
export interface CategoryOverview {
  category_id: string; slug: string; name: Record<string, string>; description: Record<string, string>; icon: string;
  sort_order: number; published_count: number; free_count: number; answered: number; correct: number; last_answered_at: string | null;
}
