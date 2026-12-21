"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import type { z } from "zod";
import { Send, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import { contactSchema } from "@/lib/validation";
import { contactAction } from "@/lib/actions/contact";

export function ContactForm() {
  const t = useTranslations("contact");
  const c = useTranslations("common");
  const [pending, start] = useTransition();
  const [state, setState] = useState<"idle" | "sent" | "error" | "rateLimited">("idle");
  const form = useForm<z.input<typeof contactSchema>>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: "", email: "", topic: "general", message: "", website: "" },
  });
  const { errors } = form.formState;
  const tr = (k?: string) => (k ? (t.has(k) ? t(k) : c("errorGeneric")) : undefined);

  if (state === "sent") return <Notice tone="go" icon={<CheckCircle2 />} className="animate-rise">{t("sent")}</Notice>;
  return (
    <form noValidate className="space-y-5" onSubmit={form.handleSubmit((v) => start(async () => {
      const r = await contactAction(v);
      setState(r.ok ? "sent" : r.error === "rateLimited" ? "rateLimited" : "error");
    }))}>
      {state === "error" ? <Notice tone="stop">{c("errorGeneric")}</Notice> : null}
      {state === "rateLimited" ? <Notice tone="signal">{c("rateLimited")}</Notice> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t("name")} htmlFor="name" error={tr(errors.name?.message)}>
          <Input id="name" autoComplete="name" aria-invalid={!!errors.name} {...form.register("name")} />
        </Field>
        <Field label={t("email")} htmlFor="email" error={tr(errors.email?.message)}>
          <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...form.register("email")} />
        </Field>
      </div>
      <Field label={t("topic")} htmlFor="topic">
        <Select id="topic" {...form.register("topic")}>
          <option value="general">{t("topicGeneral")}</option>
          <option value="payment">{t("topicPayment")}</option>
          <option value="content">{t("topicContent")}</option>
          <option value="partnership">{t("topicPartnership")}</option>
        </Select>
      </Field>
      <Field label={t("message")} htmlFor="message" error={tr(errors.message?.message)}>
        <Textarea id="message" rows={6} aria-invalid={!!errors.message} {...form.register("message")} />
      </Field>
      <div aria-hidden className="absolute -left-[9999px]">
        <label>Website<input tabIndex={-1} autoComplete="off" {...form.register("website")} /></label>
      </div>
      <Button type="submit" size="lg" disabled={pending}><Send />{pending ? t("sending") : t("send")}</Button>
    </form>
  );
}
