import { AdminHeader } from "@/components/admin/ui";
import { IntersectionEditor } from "@/components/admin/intersection-editor";
import { EMPTY_INTERSECTION } from "@/lib/admin/intersection-defaults";
import { requireStaffPage } from "@/lib/admin/guard";
import { hasRole } from "@/lib/data/session";

export const metadata = { title: "New intersection" };

export default async function NewIntersection() {
  const p = await requireStaffPage("editor");
  return (
    <>
      <AdminHeader title="New scenario" back={{ href: "/admin/intersections", label: "Intersections" }} />
      <IntersectionEditor initial={EMPTY_INTERSECTION} isReviewer={hasRole(p.role, "reviewer")} />
    </>
  );
}
