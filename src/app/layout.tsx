import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Providers } from "@/components/layout/providers";
import { publicEnv } from "@/lib/env";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin", "latin-ext", "cyrillic"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const description =
  "Master all four IELTS skills with personalized AI-powered learning, realistic mock exams and actionable feedback.";

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.siteUrl),
  title: { default: "IELTS Academy — Your IELTS journey. Smarter.", template: "%s · IELTS Academy" },
  description,
  applicationName: "IELTS Academy",
  keywords: ["IELTS", "IELTS preparation", "IELTS mock test", "IELTS writing feedback", "IELTS speaking practice", "AI tutor"],
  openGraph: {
    type: "website",
    siteName: "IELTS Academy",
    title: "IELTS Academy — Your IELTS journey. Smarter.",
    description,
    url: "/",
  },
  twitter: { card: "summary_large_image", title: "IELTS Academy", description },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F8FAFC" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0F19" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
