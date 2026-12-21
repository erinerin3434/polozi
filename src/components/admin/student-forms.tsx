"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import { grantPremiumAction, updateUserRoleAction } from "@/lib/actions/admin";

export function GrantPremiumForm({ userId }: { userId: string }) {
  const [state, action, pending] = useActionState(grantPremiumAction.bind(null, userId), null);
  return (
    <form action={action} className="space-y-3">
      <div className="grid grid-cols-[100px_1fr] gap-3">
        <Field label="Days" htmlFor="days"><Input id="days" name="days" type="number" min={1} max={730} defaultValue={30} required /></Field>
        <Field label="Reason" htmlFor="note"><Input id="note" name="note" required minLength={3} maxLength={500} placeholder="e.g. Paid in cash at school, receipt #…" /></Field>
      </div>
      {state && !state.ok ? <Notice tone="stop">{state.error}</Notice> : null}
      {state?.ok ? <Notice tone="go">Premium granted.</Notice> : null}
      <Button type="submit" size="sm" disabled={pending}>Grant premium</Button>
    </form>
  );
}

export function RoleForm({ userId, role, disabled, self }: { userId: string; role: string; disabled: boolean; self: boolean }) {
  const [state, action, pending] = useActionState(updateUserRoleAction.bind(null, userId), null);
  return (
    <form action={action} className="space-y-3">
      <Field label="Role" htmlFor="role" hint="Editors write content, reviewers approve it, admins manage users, payments and settings.">
        <Select id="role" name="role" defaultValue={role} disabled={self}>
          <option value="student">Student</option><option value="editor">Editor</option><option value="reviewer">Reviewer</option><option value="admin">Admin</option>
        </Select>
      </Field>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_disabled" defaultChecked={disabled} disabled={self} />Account disabled (cannot use staff rights)</label>
      {state && !state.ok ? <Notice tone="stop">{state.error}</Notice> : null}
      {state?.ok ? <Notice tone="go">Saved.</Notice> : null}
      <Button type="submit" size="sm" variant="outline" disabled={pending || self}>{self ? "You cannot change your own role" : "Save"}</Button>
    </form>
  );
}
