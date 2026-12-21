import "server-only";
import { notFound, redirect } from "next/navigation";
import { getProfile, hasRole, type Role } from "@/lib/data/session";

/** Server-side gate for admin pages. Unknown/insufficient roles get a 404 so the admin surface is not advertised. */
export async function requireStaffPage(min: Role = "editor") {
  const profile = await getProfile();
  if (!profile) redirect("/login?next=/admin");
  if (profile.is_disabled || !hasRole(profile.role, min)) notFound();
  return profile;
}

/** Gate for server actions; RLS and RPC role checks enforce the same rule again in the database. */
export async function requireStaffAction(min: Role = "editor") {
  const profile = await getProfile();
  if (!profile || profile.is_disabled || !hasRole(profile.role, min)) throw new Error("not_allowed");
  return profile;
}
