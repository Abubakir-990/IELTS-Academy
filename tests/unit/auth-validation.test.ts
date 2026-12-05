import { describe, expect, it } from "vitest";
import { verifyCodeSchema } from "@/lib/validations/auth";

describe("verifyCodeSchema", () => {
  it("accepts a 6-digit code and normalises the email", () => {
    const r = verifyCodeSchema.parse({ email: "  Student@Example.com ", code: "123456" });
    expect(r).toEqual({ email: "student@example.com", code: "123456" });
  });

  it("strips spaces people paste in from the email", () => {
    expect(verifyCodeSchema.parse({ email: "a@b.co", code: " 123 456 " }).code).toBe("123456");
  });

  it("accepts longer codes Supabase can be configured to send", () => {
    expect(verifyCodeSchema.safeParse({ email: "a@b.co", code: "1234567890" }).success).toBe(true);
  });

  it.each(["", "12345", "12a456", "12345678901", "abcdef"])("rejects %j", (code) => {
    expect(verifyCodeSchema.safeParse({ email: "a@b.co", code }).success).toBe(false);
  });

  it("rejects an invalid email", () => {
    expect(verifyCodeSchema.safeParse({ email: "nope", code: "123456" }).success).toBe(false);
  });
});
