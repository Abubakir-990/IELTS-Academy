"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export interface ClientActionResult<T = unknown> {
  error?: string;
  fieldErrors?: Record<string, string>;
  data?: T;
  problems?: string[];
}

/** Runs a server action, shows toasts, exposes field errors and refreshes server data on success. */
export function useAdminAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problems, setProblems] = useState<string[]>([]);
  const run = <T,>(fn: () => Promise<ClientActionResult<T>>, opts: { success?: string; onSuccess?: (data: T | undefined) => void; refresh?: boolean } = {}) =>
    start(async () => {
      const res = await fn();
      setErrors(res.fieldErrors ?? {});
      setProblems(res.problems ?? []);
      if (res.error) toast.error(res.error);
      else if (res.fieldErrors && Object.keys(res.fieldErrors).length) toast.error("Please check the highlighted fields.");
      else {
        if (opts.success) toast.success(opts.success);
        opts.onSuccess?.(res.data);
        if (opts.refresh !== false) router.refresh();
      }
    });
  return { pending, errors, problems, run };
}
