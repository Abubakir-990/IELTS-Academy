"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect } from "@/components/ui/form-controls";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/overlays";
import { setAdminRole, setPlan, setSuspended } from "@/features/admin/actions/users";
import { useAdminAction } from "@/components/admin/use-action";

export function SuspendControl({ userId, suspended, disabledReason }: { userId: string; suspended: boolean; disabledReason?: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const { pending, errors, run } = useAdminAction();
  if (disabledReason) return <p className="text-sm text-muted-foreground">{disabledReason}</p>;
  if (suspended) {
    return (
      <Button variant="secondary" loading={pending} onClick={() => run(() => setSuspended(userId, false, ""), { success: "Account reactivated" })}>
        Reactivate account
      </Button>
    );
  }
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>Suspend account</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogTitle>Suspend this account?</DialogTitle>
          <DialogDescription>The user is signed out of the app and sees a suspension notice until reactivated.</DialogDescription>
          <Field label="Reason (shown in the audit log)" htmlFor="reason" error={errors.reason}>
            <Input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="danger" loading={pending} onClick={() => run(() => setSuspended(userId, true, reason), { success: "Account suspended", onSuccess: () => setOpen(false) })}>
              Suspend
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function AdminRoleControl({ userId, isAdmin }: { userId: string; isAdmin: boolean }) {
  const { pending, run } = useAdminAction();
  return (
    <Button
      variant={isAdmin ? "secondary" : "default"}
      loading={pending}
      onClick={() => {
        if (!window.confirm(isAdmin ? "Remove administrator access from this user?" : "Give this user administrator access? They will be able to manage content and students.")) return;
        run(() => setAdminRole(userId, !isAdmin), { success: isAdmin ? "Admin role removed" : "Admin role granted" });
      }}
    >
      {isAdmin ? "Revoke admin" : "Make admin"}
    </Button>
  );
}

export function PlanControl({ userId, plan, periodEnd }: { userId: string; plan: "free" | "pro" | "premium"; periodEnd: string | null }) {
  const [v, setV] = useState({ plan, periodEnd: periodEnd?.slice(0, 10) ?? "" });
  const { pending, errors, run } = useAdminAction();
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => setPlan(userId, v), { success: "Plan updated" });
      }}
    >
      <Field label="Plan" htmlFor="plan">
        <NativeSelect id="plan" value={v.plan} onChange={(e) => setV({ ...v, plan: e.target.value as typeof plan })} className="w-36">
          <option value="free">Free</option>
          <option value="pro">Pro</option>
          <option value="premium">Premium</option>
        </NativeSelect>
      </Field>
      <Field label="Access until (optional)" htmlFor="periodEnd" error={errors.periodEnd}>
        <Input id="periodEnd" type="date" value={v.periodEnd} onChange={(e) => setV({ ...v, periodEnd: e.target.value })} disabled={v.plan === "free"} className="w-44" />
      </Field>
      <Button type="submit" loading={pending}>Save plan</Button>
    </form>
  );
}
