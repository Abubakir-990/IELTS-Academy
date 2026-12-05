"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Polls while an evaluation is pending and refreshes the page when it finishes. */
export function EvaluationPoller({
  submissionId,
  status,
  statusUrl = `/api/writing/submissions/${submissionId}`,
  pendingStatuses = ["submitted", "evaluating"],
}: {
  submissionId: string;
  status: string;
  statusUrl?: string;
  pendingStatuses?: string[];
}) {
  const router = useRouter();
  const isPending = pendingStatuses.includes(status);
  useEffect(() => {
    if (!isPending) return;
    let stopped = false;
    let delay = 3000;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const res = await fetch(statusUrl, { cache: "no-store" });
        const json = (await res.json()) as { status?: string };
        if (!stopped && json.status && json.status !== status) {
          router.refresh();
          return;
        }
      } catch {
        /* network hiccup: keep polling */
      }
      delay = Math.min(delay * 1.4, 15000);
      if (!stopped) timer = setTimeout(tick, delay);
    };
    timer = setTimeout(tick, delay);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [isPending, router, status, statusUrl]);

  if (!isPending) return null;
  return (
    <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
      <Loader2 className="size-4 animate-spin" /> Evaluating your response. This usually takes under a minute. You can leave this page; we&apos;ll notify you when it&apos;s ready.
    </p>
  );
}

export function RetryEvaluationButton({ submissionId, url = `/api/writing/submissions/${submissionId}/retry` }: { submissionId: string; url?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  return (
    <Button
      variant="secondary"
      loading={loading}
      onClick={async () => {
        setLoading(true);
        try {
          const res = await fetch(url, { method: "POST" });
          const json = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(json.error ?? "Could not retry.");
          router.refresh();
        } catch (e) {
          toast.error((e as Error).message);
        } finally {
          setLoading(false);
        }
      }}
    >
      {!loading && <RefreshCw />} Try evaluation again
    </Button>
  );
}
