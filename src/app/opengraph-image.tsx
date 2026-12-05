import { ImageResponse } from "next/og";

export const alt = "IELTS Academy — Your IELTS journey. Smarter.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#101828", color: "#F9FAFB", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <svg width="64" height="64" viewBox="0 0 32 32">
            <rect width="32" height="32" rx="9" fill="#635BFF" />
            <path d="M9 22.5V9.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M14 22.5 18.5 9.5 23 22.5M15.6 18h5.8" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </svg>
          <div style={{ fontSize: 40, fontWeight: 600 }}>IELTS Academy</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 76, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05 }}>Your IELTS journey. Smarter.</div>
          <div style={{ fontSize: 32, color: "#98A2B3" }}>Listening · Reading · Writing · Speaking · AI feedback · Mock exams</div>
        </div>
        <div style={{ display: "flex", height: 8, width: 240, borderRadius: 4, background: "#635BFF" }} />
      </div>
    ),
    size,
  );
}
