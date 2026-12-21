// Creates development accounts on a LOCAL Supabase stack. Refuses to run against non-local URLs.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is required");
if (!/^https?:\/\/(127\.0\.0\.1|localhost)/.test(url)) throw new Error("Refusing to create dev users on a non-local Supabase URL");

const admin = createClient(url, key, { auth: { persistSession: false } });
const users = [
  { email: "admin@polozi.test", password: "Polozi-admin-2026", role: "admin", full_name: "Dev Admin" },
  { email: "editor@polozi.test", password: "Polozi-editor-2026", role: "editor", full_name: "Dev Editor" },
  { email: "reviewer@polozi.test", password: "Polozi-review-2026", role: "reviewer", full_name: "Dev Reviewer" },
  { email: "student@polozi.test", password: "Polozi-student-2026", role: "student", full_name: "Ана Петровска" },
  { email: "premium@polozi.test", password: "Polozi-premium-2026", role: "student", full_name: "Arben Krasniqi", premiumDays: 30 },
];

for (const u of users) {
  const { data: list } = await admin.auth.admin.listUsers();
  let user = list.users.find((x) => x.email === u.email);
  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({
      email: u.email, password: u.password, email_confirm: true, user_metadata: { full_name: u.full_name, locale: "mk" },
    });
    if (error) throw error;
    user = data.user;
  }
  await admin.from("profiles").update({ role: u.role, full_name: u.full_name }).eq("id", user.id);
  if (u.premiumDays) {
    const { count } = await admin.from("subscriptions").select("*", { count: "exact", head: true }).eq("user_id", user.id);
    if (!count) {
      const now = new Date();
      await admin.from("subscriptions").insert({
        user_id: user.id, plan: "admin_grant", starts_at: now.toISOString(),
        ends_at: new Date(now.getTime() + u.premiumDays * 864e5).toISOString(), note: "dev seed",
      });
    }
  }
  console.log(`${u.role.padEnd(9)} ${u.email}  /  ${u.password}`);
}
