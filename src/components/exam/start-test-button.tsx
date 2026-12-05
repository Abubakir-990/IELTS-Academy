"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";

export function StartTestButton({
  testId,
  mode,
  label,
  icon,
  ...props
}: { testId: string; mode: "exam" | "practice"; label: string; icon?: React.ReactNode } & Omit<ButtonProps, "onClick">) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const start = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/attempts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ testId, mode }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not start the test.");
      router.push(`/exam/${json.id}`);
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
