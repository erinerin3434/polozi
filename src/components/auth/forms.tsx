"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import type { z } from "zod";
import { MailCheck, Eye, EyeOff } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import { forgotSchema, loginSchema, registerSchema, resetSchema } from "@/lib/validation";
import { forgotAction, loginAction, registerAction, resetAction } from "@/lib/actions/auth";

function useAuthT() {
  const t = useTranslations("auth");
  const c = useTranslations("common");
  return (key?: string) => {
    if (!key) return undefined;
    if (key === "rateLimited" || key === "errorGeneric") return c(key);
    return t.has(key) ? t(key) : c("errorGeneric");
  };
}

function PasswordInput(props: React.ComponentProps<typeof Input>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={show ? "text" : "password"} className="pr-11" />
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}
        className="absolute right-1 top-1 grid size-9 place-items-center rounded-sm text-muted hover:text-ink">
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

export function LoginForm({ next, linkError }: { next?: string; linkError?: boolean }) {
  const t = useTranslations("auth");
  const tr = useAuthT();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | undefined>(linkError ? "errLinkInvalid" : undefined);
  const form = useForm<z.input<typeof loginSchema>>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "", next } });
  const { errors } = form.formState;
  return (
    <form noValidate className="space-y-5" onSubmit={form.handleSubmit((v) => start(async () => {
      setError(undefined);
      const r = await loginAction(v);
      if (r && !r.ok) setError(r.error);
    }))}>
      {error ? <Notice tone="stop">{tr(error)}</Notice> : null}
      <Field label={t("email")} htmlFor="email" error={tr(errors.email?.message)}>
        <Input id="email" type="email" autoComplete="email" inputMode="email" aria-invalid={!!errors.email} {...form.register("email")} />
      </Field>
      <Field label={t("password")} htmlFor="password" error={tr(errors.password?.message)}>
        <PasswordInput id="password" autoComplete="current-password" aria-invalid={!!errors.password} {...form.register("password")} />
      </Field>
      <div className="-mt-2 text-right"><Link href="/forgot-password" className="text-sm text-sign hover:underline">{t("forgot")}</Link></div>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? "…" : t("loginCta")}</Button>
    </form>
  );
}

export function RegisterForm() {
  const t = useTranslations("auth");
  const tr = useAuthT();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();
  const form = useForm<z.input<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: "", email: "", password: "", confirm: "", terms: false as unknown as true },
  });
  const { errors } = form.formState;
  if (sentTo) {
    return (
      <div className="animate-rise text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-full bg-go-soft text-go"><MailCheck className="size-6" /></div>
        <h2 className="mt-5 text-2xl font-semibold">{t("checkEmailTitle")}</h2>
        <p className="mt-2 text-ink-2">{t("checkEmailBody", { email: sentTo })}</p>
      </div>
    );
  }
  return (
    <form noValidate className="space-y-5" onSubmit={form.handleSubmit((v) => start(async () => {
      setError(undefined);
      const r = await registerAction(v);
      if (!r) return;
      if (!r.ok) { setError(r.error); return; }
      if (r.data?.needsConfirmation) setSentTo(r.data.email);
    }))}>
      {error ? <Notice tone="stop">{tr(error)}</Notice> : null}
      <Field label={t("fullName")} htmlFor="fullName" error={tr(errors.fullName?.message)}>
        <Input id="fullName" autoComplete="name" aria-invalid={!!errors.fullName} {...form.register("fullName")} />
      </Field>
      <Field label={t("email")} htmlFor="email" error={tr(errors.email?.message)}>
        <Input id="email" type="email" autoComplete="email" inputMode="email" aria-invalid={!!errors.email} {...form.register("email")} />
      </Field>
      <Field label={t("password")} htmlFor="password" hint={t("passwordHint")} error={tr(errors.password?.message)}>
        <PasswordInput id="password" autoComplete="new-password" aria-invalid={!!errors.password} {...form.register("password")} />
      </Field>
      <Field label={t("confirmPassword")} htmlFor="confirm" error={tr(errors.confirm?.message)}>
        <PasswordInput id="confirm" autoComplete="new-password" aria-invalid={!!errors.confirm} {...form.register("confirm")} />
      </Field>
      <div>
        <label className="flex items-start gap-3 text-sm leading-relaxed text-ink-2">
          <input type="checkbox" className="mt-0.5 size-4.5 shrink-0 accent-ink" {...form.register("terms")} />
          <span>{t.rich("acceptTerms", {
            terms: (c) => <Link href="/terms" target="_blank" className="text-sign underline-offset-2 hover:underline">{c}</Link>,
            privacy: (c) => <Link href="/privacy" target="_blank" className="text-sign underline-offset-2 hover:underline">{c}</Link>,
          })}</span>
        </label>
        {errors.terms ? <p role="alert" className="mt-1.5 text-sm text-stop">{tr("errTerms")}</p> : null}
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? "…" : t("registerCta")}</Button>
    </form>
  );
}

export function ForgotForm() {
  const t = useTranslations("auth");
  const tr = useAuthT();
  const [pending, start] = useTransition();
  const [sent, setSent] = useState(false);
  const form = useForm<z.input<typeof forgotSchema>>({ resolver: zodResolver(forgotSchema), defaultValues: { email: "" } });
  if (sent) return <Notice tone="go" icon={<MailCheck />}>{t("forgotSent")}</Notice>;
  return (
    <form noValidate className="space-y-5" onSubmit={form.handleSubmit((v) => start(async () => { await forgotAction(v); setSent(true); }))}>
      <Field label={t("email")} htmlFor="email" error={tr(form.formState.errors.email?.message)}>
        <Input id="email" type="email" autoComplete="email" {...form.register("email")} />
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{t("forgotCta")}</Button>
    </form>
  );
}

export function ResetForm() {
  const t = useTranslations("auth");
  const tr = useAuthT();
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string>();
  const form = useForm<z.input<typeof resetSchema>>({ resolver: zodResolver(resetSchema), defaultValues: { password: "", confirm: "" } });
  const { errors } = form.formState;
  if (done) {
    return (
      <div className="space-y-5">
        <Notice tone="go">{t("resetDone")}</Notice>
        <Button asChild size="lg" className="w-full"><Link href="/app">→</Link></Button>
      </div>
    );
  }
  return (
    <form noValidate className="space-y-5" onSubmit={form.handleSubmit((v) => start(async () => {
      const r = await resetAction(v);
      if (r.ok) setDone(true); else setError(r.error);
    }))}>
      {error ? <Notice tone="stop">{tr(error)}</Notice> : null}
      <Field label={t("password")} htmlFor="password" hint={t("passwordHint")} error={tr(errors.password?.message)}>
        <PasswordInput id="password" autoComplete="new-password" {...form.register("password")} />
      </Field>
      <Field label={t("confirmPassword")} htmlFor="confirm" error={tr(errors.confirm?.message)}>
        <PasswordInput id="confirm" autoComplete="new-password" {...form.register("confirm")} />
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{t("resetCta")}</Button>
    </form>
  );
}
