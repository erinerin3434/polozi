"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import { localeNames, locales } from "@/i18n/routing";
import { changePasswordAction, updateProfileAction } from "@/lib/actions/student";

export function ProfileForm({ fullName, locale, dailyGoal }: { fullName: string; locale: string; dailyGoal: number }) {
  const t = useTranslations("app.account");
  const c = useTranslations("common");
  const router = useRouter();
  const [state, setState] = useState<"idle" | "saved" | "error">("idle");
  const [pending, start] = useTransition();
  return (
    <form className="space-y-5" onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      start(async () => {
        const r = await updateProfileAction({ fullName: fd.get("fullName"), locale: fd.get("locale"), dailyGoal: fd.get("dailyGoal") });
        if (!r.ok) { setState("error"); return; }
        setState("saved");
        if (r.data.locale !== locale) router.replace("/app/account", { locale: r.data.locale });
      });
    }}>
      {state === "error" ? <Notice tone="stop">{c("errorGeneric")}</Notice> : null}
      <Field label={t("fullName")} htmlFor="fullName"><Input id="fullName" name="fullName" defaultValue={fullName} required minLength={2} maxLength={120} /></Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t("language")} htmlFor="locale">
          <Select id="locale" name="locale" defaultValue={locale}>{locales.map((l) => <option key={l} value={l}>{localeNames[l]}</option>)}</Select>
        </Field>
        <Field label={t("dailyGoal")} htmlFor="dailyGoal"><Input id="dailyGoal" name="dailyGoal" type="number" min={5} max={200} defaultValue={dailyGoal} /></Field>
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? c("saving") : c("save")}</Button>
        {state === "saved" ? <span className="flex items-center gap-1 text-sm text-go animate-fade"><Check className="size-4" />{t("saved")}</span> : null}
      </div>
    </form>
  );
}

export function PasswordForm() {
  const t = useTranslations("app.account");
  const ta = useTranslations("auth");
  const c = useTranslations("common");
  const [state, setState] = useState<"idle" | "saved" | "error">("idle");
  const [pending, start] = useTransition();
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const pw = String(new FormData(form).get("password") ?? "");
      start(async () => {
        const r = await changePasswordAction(pw);
        setState(r.ok ? "saved" : "error");
        if (r.ok) form.reset();
      });
    }}>
      {state === "saved" ? <Notice tone="go">{t("passwordChanged")}</Notice> : null}
      {state === "error" ? <Notice tone="stop">{ta("errWeakPassword")}</Notice> : null}
      <Field label={t("newPassword")} htmlFor="password" hint={ta("passwordHint")}>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required />
      </Field>
      <Button type="submit" variant="outline" disabled={pending}>{pending ? c("saving") : t("changePassword")}</Button>
    </form>
  );
}
