import { expect, test } from "@playwright/test";

const PAGES = [
  ["/", /Your IELTS journey/],
  ["/features", /complete IELTS preparation platform/i],
  ["/pricing", /plans/i],
  ["/about", /respects your time/i],
  ["/contact", /hear from you/i],
  ["/faq", /frequently asked questions/i],
  ["/terms", /terms/i],
  ["/privacy", /privacy/i],
  ["/login", /welcome back/i],
  ["/register", /create|account/i],
  ["/forgot-password", /password/i],
] as const;

for (const [path, heading] of PAGES) {
  test(`${path} renders without console errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(heading);
    expect(errors).toEqual([]);
  });
}

test("unknown pages return 404", async ({ page }) => {
  const res = await page.goto("/definitely-not-a-page");
  expect(res?.status()).toBe(404);
});

test("security headers are set", async ({ request }) => {
  const res = await request.get("/");
  const h = res.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["content-security-policy"]).toContain("object-src 'none'");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-powered-by"]).toBeUndefined();
});

test("pricing shows that online payments are not live", async ({ page }) => {
  await page.goto("/pricing");
  await expect(page.getByText(/payments?.*(not|coming|pending)/i).first()).toBeVisible();
});
