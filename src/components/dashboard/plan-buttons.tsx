"use client";

import { useTransition } from "react";
import { CalendarClock, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { regeneratePlan, rescheduleMissed } from "@/features/study-plans/actions";

export function RegeneratePlanButton({ label = "Regenerate plan", ...props }: ButtonProps & { label?: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      {...props}
      loading={pending}
      onClick={() =>
        start(async () => {
          const res = await regeneratePlan();
          if (res.error) toast.error(res.error);
          else toast.success("Your study plan has been updated");
        })
      }
    >
      {!pending && <RefreshCw />}
      {label}
    </Button>
  );
}

export function RescheduleButton() {
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      variant="secondary"
      loading={pending}
      onClick={() =>
        start(async () => {
          const res = await rescheduleMissed();
          if (res.error) toast.error(res.error);
          else toast.success(res.moved ? `Moved ${res.moved} missed task${res.moved === 1 ? "" : "s"} forward` : "No missed tasks to move");
        })
      }
    >
      {!pending && <CalendarClock />}
      Reschedule missed
    </Button>
  );
}
