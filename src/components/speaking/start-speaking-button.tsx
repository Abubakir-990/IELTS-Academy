"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";

export type SpeakingMode = "part1" | "part2" | "part3" | "full";

export function StartSpeakingButton({
  mode,
  attemptId,
  topicId,
  label,
  icon,
  ...props
}: {
  mode: SpeakingMode;
  attemptId?: string;
  topicId?: string;
  label: string;
  icon?: React.ReactNode;
} & Omit<ButtonProps, "onClick">) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const start = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/speaking/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, attemptId, topicId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not start the speaking session.");
      router.push(`/dashboard/speaking/session/${json.id}`);
    } catch (e) {
      toast.error((e as Error).message);
      setLoading(false);
    }
  };
  return (
    <Button {...props} loading={loading} onClick={start}>
      {!loading && icon}
      {label}
    </Button>
  );
}
