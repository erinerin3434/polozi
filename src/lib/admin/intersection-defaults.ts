import type { CorrectOrder, Scene } from "@/lib/intersections/types";

type Loc = "mk" | "sq" | "en";
export type IntersectionTr = { title: string; prompt: string; explanation: string; rule_reference: string };
export interface IntersectionInput {
  id?: string; slug: string; scene: Scene; correct_order: CorrectOrder; difficulty: number; sort_order: number;
  status: "draft" | "published" | "archived"; review_status: "draft" | "in_review" | "approved" | "changes_requested";
  source_reference: string | null; last_verified_at: string | null; is_free: boolean; translations: Record<Loc, IntersectionTr>;
}

export const EMPTY_INTERSECTION: IntersectionInput = {
  slug: "", difficulty: 1, sort_order: 0, status: "draft", review_status: "draft", source_reference: null, last_verified_at: null, is_free: false,
  scene: { layout: "cross", approaches: { N: {}, E: {}, S: {}, W: {} }, vehicles: [
    { id: "A", type: "car", from: "S", to: "N", color: "blue" }, { id: "B", type: "car", from: "W", to: "E", color: "red" },
  ] },
  correct_order: [["B"], ["A"]],
  translations: { mk: { title: "", prompt: "", explanation: "", rule_reference: "" }, sq: { title: "", prompt: "", explanation: "", rule_reference: "" }, en: { title: "", prompt: "", explanation: "", rule_reference: "" } },
};

