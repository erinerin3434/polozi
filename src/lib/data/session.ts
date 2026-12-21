import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type Role = "student" | "editor" | "reviewer" | "admin";
export interface Profile {
  id: string; email: string | null; full_name: string; locale: "mk" | "sq" | "en"; role: Role; daily_goal: number; is_disabled: boolean;
}
export interface Access {
  is_premium: boolean; premium_until: string | null; free_daily_limit: number; used_today: number; remaining_today: number | null; role: Role;
}

/** Verified user (getUser hits the auth server, so it cannot be spoofed by a forged cookie). */
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
});

export const getProfile = cache(async (): Promise<Profile | null> => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("id,email,full_name,locale,role,daily_goal,is_disabled").eq("id", user.id).single();
  return (data as Profile) ?? null;
});

export const getAccess = cache(async (): Promise<Access | null> => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_my_access");
  if (error) return null;
  return data as Access;
});

export const ROLE_RANK: Record<Role, number> = { student: 0, editor: 1, reviewer: 2, admin: 3 };
export function hasRole(role: Role | undefined, required: Role) {
  return !!role && ROLE_RANK[role] >= ROLE_RANK[required];
}
