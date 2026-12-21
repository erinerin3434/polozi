import { startPracticeAction } from "@/lib/actions/student";

/** Entry point used by recommendation links (rendered with prefetch disabled). Creates a session and redirects. */
export default async function NewPractice({ searchParams }: PageProps<"/[locale]/app/practice/new">) {
  const sp = await searchParams;
  const mode = sp.mode === "mistakes" ? "mistakes" : sp.category ? "category" : "mixed";
  await startPracticeAction(mode, typeof sp.category === "string" ? sp.category : null);
  return null;
}
