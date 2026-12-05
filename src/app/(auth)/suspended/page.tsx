import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { AuthCard } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/features/auth/actions";

export const metadata: Metadata = { title: "Account suspended", robots: { index: false } };

export default function SuspendedPage() {
  return (
    <AuthCard title="Account suspended">
      <div className="flex flex-col items-center gap-4 text-center">
        <ShieldAlert className="size-10 text-danger" />
        <p className="text-sm text-muted-foreground">
          Your account has been suspended. If you believe this is a mistake, please{" "}
          <Link href="/contact" className="text-primary hover:underline">contact us</Link>.
        </p>
        <form action={signOutAction} className="w-full">
          <Button type="submit" variant="secondary" className="w-full">Sign out</Button>
        </form>
      </div>
    </AuthCard>
  );
}
