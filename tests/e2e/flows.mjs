/**
 * End-to-end flows against a running app (`npm run build && npm start`) and a LOCAL Supabase with dev users.
 * Usage: node tests/e2e/flows.mjs [baseUrl] [screenshotDir]
 * Uses the pre-installed Playwright Chromium.
 */
import { createRequire } from "node:module";
// Resolve Playwright via require() so a globally installed copy (NODE_PATH) also works.
const { chromium } = createRequire(import.meta.url)("playwright");
import { mkdirSync } from "node:fs";

const BASE = process.argv[2] ?? "http://127.0.0.1:3000";
const SHOTS = process.argv[3] ?? "./e2e-screenshots";
mkdirSync(SHOTS, { recursive: true });
const results = [];
const check = (name, ok, extra = "") => { results.push({ name, ok }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? `  — ${extra}` : ""}`); };

const browser = await chromium.launch();
const errors = [];
async function ctx(viewport = { width: 1280, height: 860 }) {
  const c = await browser.newContext({ viewport, deviceScaleFactor: 1, locale: "en-US" });
  c.on("page", (p) => {
    p.on("pageerror", (e) => errors.push(`${p.url()}: ${e.message}`));
    p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|favicon/.test(m.text())) errors.push(`${p.url()}: ${m.text()}`); });
  });
  return c;
}
async function login(page, email, password, next = "/en/app") {
  await page.goto(`${BASE}/en/login?next=${encodeURIComponent(next)}`);
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.endsWith("/login"), { timeout: 15000 });
}
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// ---------- Public pages, 3 languages, mobile overflow ----------
{
  const c = await ctx({ width: 375, height: 812 });
  const page = await c.newPage();
  for (const path of ["/", "/sq", "/en", "/pricing", "/en/faq", "/sq/about", "/contact", "/privacy", "/terms", "/login", "/register"]) {
    const r = await page.goto(BASE + path, { waitUntil: "networkidle" });
    const ov = await overflow(page);
    check(`mobile ${path} loads without horizontal overflow`, r.status() === 200 && ov <= 0, `status ${r.status()}, overflow ${ov}px`);
  }
  await page.goto(BASE + "/");
  check("mk hero headline present", (await page.textContent("h1"))?.includes("Подготви се"));
  await page.screenshot({ path: `${SHOTS}/home-mobile.png`, fullPage: true });
  await page.goto(BASE + "/en/pricing");
  await page.screenshot({ path: `${SHOTS}/pricing-mobile.png`, fullPage: true });
  await c.close();

  const d = await ctx();
  const p2 = await d.newPage();
  await p2.goto(BASE + "/", { waitUntil: "networkidle" });
  await p2.screenshot({ path: `${SHOTS}/home-desktop.png`, fullPage: true });
  const canonical = await p2.getAttribute('link[rel="canonical"]', "href");
  const hreflangs = await p2.locator('link[rel="alternate"][hreflang]').count();
  const jsonld = await p2.locator('script[type="application/ld+json"]').count();
  check("home has canonical, hreflang and JSON-LD", !!canonical && hreflangs >= 3 && jsonld >= 1, `${canonical} / ${hreflangs} / ${jsonld}`);
  // interactive preview on homepage
  const firstOption = p2.locator('[role="radio"]').first();
  if (await firstOption.count()) { await firstOption.click(); check("homepage question preview is interactive", true); }
  await d.close();
}

// ---------- New student: register → practice → limits & locks ----------
const email = `e2e-${Date.now()}@polozi.test`;
{
  const c = await ctx();
  const page = await c.newPage();
  await page.goto(`${BASE}/en/register`);
  await page.fill("#fullName", "Test Student");
  await page.fill("#email", email);
  await page.fill("#password", "E2e-password-2026");
  await page.fill("#confirm", "E2e-password-2026");
  const terms = page.locator('input[type="checkbox"]');
  if (await terms.count()) await terms.first().check();
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/en\/app/, { timeout: 15000 });
  check("registration signs the student in", page.url().includes("/en/app"));
  await page.locator("h1").first().waitFor();
  await page.screenshot({ path: `${SHOTS}/dashboard-new.png`, fullPage: true });
  check("dashboard shows readiness explanation for new student", (await page.content()).toLowerCase().includes("readiness"));

  await page.goto(`${BASE}/en/app/learn`);
  await page.locator("form button").nth(1).click();
  await page.waitForURL(/\/app\/practice\/[0-9a-f-]{36}/, { timeout: 15000 });
  await page.locator('[role="radio"], [role="checkbox"]').first().waitFor();
  await page.locator('[role="radio"], [role="checkbox"]').first().click();
  await page.getByRole("button", { name: "Check answer" }).click();
  await page.getByText(/^(Correct|Incorrect)$/).first().waitFor({ timeout: 10000 });
  check("practice gives immediate feedback", true);
  await page.screenshot({ path: `${SHOTS}/practice-feedback.png`, fullPage: true });

  await page.goto(`${BASE}/en/app/exam`);
  check("mock exam is locked for free plan", (await page.content()).includes("Premium"));
  await page.goto(`${BASE}/en/app/upgrade`);
  check("upgrade shows no payment methods until bank details are configured", (await page.content()).includes("Online payments are not available yet"));

  const ov = await (async () => { await page.setViewportSize({ width: 375, height: 812 }); await page.goto(`${BASE}/en/app`); return overflow(page); })();
  check("student dashboard has no horizontal overflow on mobile", ov <= 0, `${ov}px`);
  await page.screenshot({ path: `${SHOTS}/dashboard-mobile.png`, fullPage: true });

  // student cannot reach admin
  await page.goto(`${BASE}/admin`);
  check("student sees 'No access' on /admin", (await page.content()).includes("No access"));
  await c.close();
}

// ---------- Admin configures bank transfer; student pays; admin confirms ----------
{
  const a = await ctx();
  const admin = await a.newPage();
  await login(admin, "admin@polozi.test", "Polozi-admin-2026", "/admin");
  await admin.goto(`${BASE}/admin/settings`);
  await admin.fill("#rec", "Polozi DOOEL (DEV)");
  await admin.fill("#bank", "Dev Bank");
  await admin.fill("#iban", "MK07 000 0000000000 00");
  await admin.getByRole("button", { name: "Save settings" }).click();
  await admin.getByText("Settings saved.").waitFor();
  check("admin saves bank transfer settings", true);

  const s = await ctx();
  const st = await s.newPage();
  await login(st, email, "E2e-password-2026");
  await st.goto(`${BASE}/en/app/upgrade`);
  await st.getByRole("radio", { name: /Bank transfer/ }).click();
  await st.getByRole("button", { name: "Continue" }).click();
  await st.waitForURL(/\/app\/upgrade\/[0-9a-f-]{36}/, { timeout: 15000 });
  const ref = (await st.locator("dd .font-mono").last().textContent())?.trim();
  check("bank transfer shows instructions with reference", !!ref && ref.length === 10, ref);
  await st.screenshot({ path: `${SHOTS}/payment-instructions.png`, fullPage: true });
  await st.goto(`${BASE}/en/app/account`);
  check("payment history shows pending payment", (await st.content()).includes("Awaiting payment"));

  await admin.goto(`${BASE}/admin/payments?ref=${ref}`);
  admin.once("dialog", (d) => d.accept());
  await admin.getByRole("button", { name: "Confirm received" }).click();
  await admin.locator("tbody span", { hasText: /^paid$/ }).first().waitFor({ timeout: 10000 });
  check("admin confirms payment", true);
  await admin.screenshot({ path: `${SHOTS}/admin-payments.png`, fullPage: true });

  await st.goto(`${BASE}/en/app/account`);
  const acct = await st.content();
  check("student becomes premium with expiry date", acct.includes("Premium is active until"));

  // ---------- Premium: mock exam end-to-end ----------
  await st.goto(`${BASE}/en/app/exam`);
  await st.getByRole("button", { name: /Start mock exam|Resume/ }).click();
  await st.waitForURL(/\/app\/exam\/[0-9a-f-]{36}/, { timeout: 15000 });
  await st.getByRole("timer").waitFor();
  for (let i = 0; i < 3; i++) {
    await st.locator('[role="radio"], [role="checkbox"]').first().click();
    const next = st.getByRole("button", { name: /^Question \d+$/ });
    if (await next.count()) await next.last().click();
  }
  await st.screenshot({ path: `${SHOTS}/exam-runner.png`, fullPage: true });
  await st.getByRole("button", { name: "Submit exam" }).first().click();
  await st.getByRole("button", { name: "Submit now" }).click();
  await st.getByText("Your result").waitFor({ timeout: 15000 });
  const resultText = await st.content();
  check("exam submits and shows result (unanswered count as wrong)", /Not passed|Passed/.test(resultText));
  await st.screenshot({ path: `${SHOTS}/exam-result.png`, fullPage: true });

  // ---------- Intersections ----------
  await st.goto(`${BASE}/en/app/intersections`);
  await st.locator('a[href*="/app/intersections/"]').first().click();
  await st.waitForURL(/\/app\/intersections\/[0-9a-f-]{36}/);
  await st.locator("svg [role=button], svg g[tabindex]").first().waitFor({ timeout: 5000 }).catch(() => {});
  await st.screenshot({ path: `${SHOTS}/intersection.png`, fullPage: true });
  check("intersection scenario page renders", (await st.locator("svg").count()) > 0);

  // ---------- Admin pages load ----------
  for (const path of ["/admin", "/admin/questions", "/admin/questions/new", "/admin/questions/import", "/admin/categories", "/admin/intersections",
    "/admin/intersections/new", "/admin/translations", "/admin/media", "/admin/exams", "/admin/students", "/admin/payments",
    "/admin/announcements", "/admin/reports", "/admin/reports?tab=messages", "/admin/audit", "/admin/settings"]) {
    const r = await admin.goto(BASE + path, { waitUntil: "load" });
    const h1 = (await admin.locator("main h1").first().textContent({ timeout: 5000 }).catch(() => ""))?.trim();
    check(`admin ${path}`, r.status() === 200 && !!h1 && h1 !== "Not found or not permitted", `status ${r.status()}, h1 "${h1}"`);
  }
  await admin.goto(`${BASE}/admin`);
  await admin.screenshot({ path: `${SHOTS}/admin-overview.png`, fullPage: true });
  await admin.goto(`${BASE}/admin/questions`);
  await admin.locator("tbody a").first().click();
  await admin.waitForURL(/\/admin\/questions\/[0-9a-f-]{36}/);
  await admin.screenshot({ path: `${SHOTS}/admin-question-editor.png`, fullPage: true });
  const csv = await admin.request.get(`${BASE}/admin/questions/export`);
  check("CSV export downloads", csv.status() === 200 && (await csv.text()).includes("prompt_mk"));
  await a.close();

  // editor cannot open admin-only pages
  const e = await ctx();
  const ed = await e.newPage();
  await login(ed, "editor@polozi.test", "Polozi-editor-2026", "/admin");
  await ed.goto(`${BASE}/admin/students`);
  check("editor cannot open /admin/students", (await ed.locator("main h1").first().textContent()) === "Not found or not permitted");
  await ed.goto(`${BASE}/admin/payments`);
  check("editor cannot open /admin/payments", (await ed.locator("main h1").first().textContent()) === "Not found or not permitted");
  const exp = await ed.request.get(`${BASE}/admin/questions/export`);
  check("editor may export questions", exp.status() === 200);
  await e.close();
  await s.close();
}

// unauthenticated export is refused
{
  const c = await ctx();
  const r = await c.request.get(`${BASE}/admin/questions/export`, { maxRedirects: 0 });
  check("anonymous CSV export is refused", r.status() === 307 || r.status() === 404, `status ${r.status()}`);
  await c.close();
}

await browser.close();
if (errors.length) { console.log("\nBrowser errors:"); for (const e of [...new Set(errors)].slice(0, 20)) console.log(" -", e); }
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
