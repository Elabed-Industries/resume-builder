import { chromium } from 'playwright';

const base = 'http://localhost:3244';
const out = 'screenshots';
const browser = await chromium.launch();

async function shot(name, fn, viewport = { width: 1440, height: 900 }) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1.5 });
  const page = await ctx.newPage();
  try {
    await page.goto(base, { waitUntil: 'networkidle' });
    await fn(page);
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log('✓', name);
  } catch (e) {
    console.log('✗', name, e.message.slice(0, 120));
  }
  await ctx.close();
}

// 1. Builder
await shot('01-builder', async (page) => {
  await page.waitForTimeout(1500);
});

// 2. Jobs tab + search
await shot('02-jobs-search', async (page) => {
  await page.getByRole('button', { name: 'Jobs', exact: true }).click();
  await page.getByPlaceholder('e.g. frontend engineer react').fill('developer');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.waitForTimeout(6000);
});

// 3. Auto-pilot panel (same page scrolled up)
await shot('03-autopilot', async (page) => {
  await page.getByRole('button', { name: 'Jobs', exact: true }).click();
  await page.waitForTimeout(800);
});

// 4. Scholarships
await shot('04-scholarships', async (page) => {
  await page.getByRole('button', { name: 'Scholarships' }).click();
  await page.getByPlaceholder('e.g. masters computer science fully funded').fill('masters');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.waitForTimeout(6000);
});

// 5. Applications (empty state)
await shot('05-applications', async (page) => {
  await page.getByRole('button', { name: /Applications/ }).click();
  await page.waitForTimeout(800);
});

// 6. Generate-from-notes modal
await shot('06-generate-notes-modal', async (page) => {
  await page.getByRole('button', { name: /Generate from notes/ }).click();
  await page.waitForTimeout(500);
  await page.getByRole('textbox').last().fill('Backend engineer, 5 years. Worked at Stripe on payments dashboard in Go and React, cut latency 40%. CS degree from UIUC 2020. Know Python, Go, k8s.');
  await page.waitForTimeout(300);
});

// 7. Employer portal (login)
await shot('07-employer-login', async (page) => {
  await page.goto(base + '/employer', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
});

// 8. Employer register tab
await shot('08-employer-register', async (page) => {
  await page.goto(base + '/employer', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Sign up' }).click();
  await page.getByPlaceholder('Acme Inc.').fill('TechCo');
  await page.getByPlaceholder('you@company.com').fill('hr@techco.com');
  await page.getByPlaceholder('At least 8 characters').fill('password123');
  await page.waitForTimeout(400);
});

// 9. Mobile builder
await shot('09-mobile-builder', async (page) => {
  await page.waitForTimeout(1200);
}, { width: 390, height: 844, isMobile: true, deviceScaleFactor: 2 });

await browser.close();
console.log('done');
