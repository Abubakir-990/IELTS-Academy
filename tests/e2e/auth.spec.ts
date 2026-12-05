import { expect, test } from "@playwright/test";

for (const path of ["/dashboard", "/dashboard/progress", "/dashboard/community", "/dashboard/community/new", "/dashboard/ai-tutor/speak", "/admin", "/admin/users", "/admin/community", "/onboarding", "/exam/00000000-0000-0000-0000-000000000000"]) {
  test(`${path} is not reachable without a session`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);
  });
}

test("register validates fields in the browser", async ({ page }) => {
  await page.goto("/register");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter your full name")).toBeVisible();
  await expect(page.getByText("Enter a valid email address")).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Use at least 8 characters")).toBeVisible();
  await expect(page.getByText("You must accept the terms to continue")).toBeVisible();
});

test("login reports honestly when authentication isn't configured", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("student@example.com");
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText(/not configured/i).first()).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test("verify-email takes a code and validates it", async ({ page }) => {
  await page.goto("/verify-email?email=student%40example.com");
  await expect(page.getByText("student@example.com")).toBeVisible();
  const code = page.getByLabel("Verification code");
  await code.fill("12ab");
  await page.getByRole("button", { name: "Verify and continue" }).click();
  // Without Supabase the action stops before validation; with it, the code is rejected. Either way: no redirect.
  await expect(page.getByText(/not configured|Enter the code from the email/i).first()).toBeVisible();
  await expect(page).toHaveURL(/\/verify-email/);
  await expect(page.getByRole("button", { name: "Send a new code" })).toBeEnabled();
});

test("API routes reject anonymous requests", async ({ request }) => {
  expect((await request.post("/api/tutor/chat", { data: { message: "hi" } })).status()).toBe(401);
  expect((await request.post("/api/attempts", { data: {} })).status()).toBe(401);
  expect((await request.post("/api/atlas/voice", { multipart: { persona: "street", language: "uz", text: "salom" } })).status()).toBe(401);
  expect((await request.get("/api/cron/daily-reminders")).status()).toBe(401);
  expect((await request.get("/api/cron/daily-reminders", { headers: { authorization: "Bearer wrong" } })).status()).toBe(401);
});
