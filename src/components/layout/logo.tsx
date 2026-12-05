import Link from "next/link";
import { cn } from "@/lib/utils/cn";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-8", className)}>
      <rect width="32" height="32" rx="9" fill="#635BFF" />
      <path d="M9 22.5V9.5" stroke="white" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M14 22.5 18.5 9.5 23 22.5M15.6 18h5.8" stroke="white" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2.5 font-semibold tracking-tight", className)} aria-label="IELTS Academy home">
      <LogoMark />
      <span className="text-[15px]">IELTS Academy</span>
    </Link>
  );
}
