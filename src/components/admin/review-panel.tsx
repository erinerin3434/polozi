"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { Notice, Panel } from "@/components/ui/misc";
import { StatusBadge } from "./ui";
import { reviewQuestionAction, setQuestionStatusAction } from "@/lib/actions/admin";

export function ReviewPanel({ id, review, status, isReviewer }: { id: string; review: string; status: string; isReviewer: boolean }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) => start(async () => {
    setError(null);
    const r = await fn();
    if (!r.ok) setError(r.error ?? "Failed"); else { setNote(""); router.refresh(); }
  });
  return (
    <Panel className="p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Review</h2>
        <div className="flex gap-1.5"><StatusBadge status={status} /><StatusBadge status={review} /></div>
      </div>
      <p className="mt-2 text-sm text-ink-2">
        {review === "approved" ? "Approved by a reviewer. It can be published."
          : review === "in_review" ? "Waiting for a reviewer."
          : review === "changes_requested" ? "A reviewer asked for changes. Edit and resubmit."
          : "Not yet submitted for review."}
      </p>
      {isReviewer || review !== "in_review" ? (
        <Textarea className="mt-3 min-h-20" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} aria-label="Review note" maxLength={2000} />
      ) : null}
      {error ? <Notice tone="stop" className="mt-3">{error}</Notice> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {(review === "draft" || review === "changes_requested") ? (
          <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => reviewQuestionAction(id, "in_review", note))}>Submit for review</Button>
        ) : null}
        {isReviewer && review !== "approved" ? (
          <Button size="sm" disabled={pending} onClick={() => run(() => reviewQuestionAction(id, "approved", note))}>Approve</Button>
        ) : null}
        {isReviewer && review !== "changes_requested" ? (
          <Button size="sm" variant="danger" disabled={pending} onClick={() => run(() => reviewQuestionAction(id, "changes_requested", note))}>Request changes</Button>
        ) : null}
        {review === "approved" && status !== "published" ? (
          <Button size="sm" variant="signal" disabled={pending} onClick={() => run(() => setQuestionStatusAction(id, "published"))}>Publish</Button>
        ) : null}
        {status === "published" ? (
          <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => setQuestionStatusAction(id, "draft"))}>Unpublish</Button>
        ) : null}
        {status !== "archived" ? (
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setQuestionStatusAction(id, "archived"))}>Archive</Button>
        ) : (
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setQuestionStatusAction(id, "draft"))}>Restore as draft</Button>
        )}
      </div>
    </Panel>
  );
}
