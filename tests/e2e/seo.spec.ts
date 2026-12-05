import { expect, test } from "@playwright/test";

test("sitemap lists public pages only", async ({ request }) => {
  const res = await request.get("/sitemap.xml");
  expect(res.status()).toBe(200);
  const xml = await res.text();
  for (const p of ["/features", "/pricing", "/faq"]) expect(xml).toContain(`${p}</loc>`);
  expect(xml).not.toContain("/dashboard");
  expect(xml).not.toContain("/admin");
});

test("robots disallows private areas", async ({ request }) => {
  const txt = await (await request.get("/robots.txt")).text();
  for (const p of ["/dashboard", "/admin", "/api"]) expect(txt).toContain(`Disallow: ${p}`);
  expect(txt).toContain("Sitemap:");
});

test("Open Graph image, manifest and icon are served", async ({ request, page }) => {
  const og = await request.get("/opengraph-image");
  expect(og.status()).toBe(200);
  expect(og.headers()["content-type"]).toContain("image/png");
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.name).toBe("IELTS Academy");
  expect((await request.get("/icon.svg")).status()).toBe(200);
  await page.goto("/");
  await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
});
