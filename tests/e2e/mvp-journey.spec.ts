/**
 * T029: MVP acceptance journey (PRD §25) against a running app + Supabase.
 *
 * Requires a Supabase stack with email confirmation disabled (the `supabase start`
 * default) and NEXT_PUBLIC_SUPABASE_URL set; otherwise the suite is skipped.
 */
import { expect, test, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';

test.skip(
  !process.env.NEXT_PUBLIC_SUPABASE_URL,
  'Needs a Supabase stack (NEXT_PUBLIC_SUPABASE_URL)',
);

const PASSWORD = 'Correct-Horse-9';

function isoDate(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toISOString().slice(0, 10);
}

async function register(page: Page, name: string) {
  const email = `e2e-${randomUUID()}@example.test`;
  await page.goto('/register');
  await page.getByLabel('Display name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  return email;
}

test.describe('MVP journey', () => {
  test.describe.configure({ mode: 'serial' });

  test('student plans, studies and tracks progress end to end', async ({ page, browser }, info) => {
    test.skip(
      info.project.name !== 'desktop',
      'Full journey runs on desktop; mobile covers layout below',
    );
    test.setTimeout(120_000);

    // US1: register lands on the dashboard with a server-verified session.
    await register(page, 'Mona');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hello, Mona');

    // US2: routine with wake/sleep times.
    await page.goto('/settings');
    await page.getByLabel('Wake-up time').fill('07:00');
    await page.getByLabel('Sleep time').fill('23:00');
    await page.getByRole('button', { name: 'Save routine' }).click();
    await expect(page.getByRole('button', { name: 'Save routine' })).toBeEnabled();

    // US3: course with a manual topic.
    await page.goto('/courses?new=1');
    await page.getByLabel('Course name').fill('Calculus II');
    await page.getByRole('button', { name: 'Save course' }).click();
    await expect(page.getByRole('heading', { name: /Calculus II/ })).toBeVisible();
    await page.getByRole('button', { name: 'Add topic' }).click();
    await page.getByLabel('Title', { exact: true }).fill('Integration by parts');
    await page.getByRole('button', { name: 'Save topic' }).click();
    await expect(page.getByText('0 of 1 topics completed')).toBeVisible();
    const courseId = (await page
      .locator('section[id^="course-"]')
      .first()
      .getAttribute('id'))!.replace('course-', '');

    // US3: book with a daily reading target.
    await page.goto('/books?new=1');
    await page.getByLabel('Title', { exact: true }).fill('Deep Work');
    await page.getByLabel('Total pages').fill('300');
    await page.getByLabel('Target finish date').fill(isoDate(9));
    await page.getByRole('button', { name: 'Save book' }).click();
    await expect(page.getByText(/Read \d+ pages today/)).toBeVisible();

    // US3: goal with milestone and task; completing the task completes the goal.
    await page.goto('/goals?new=1');
    await page.getByLabel('Goal', { exact: true }).fill('Learn React');
    await page.getByRole('button', { name: 'Save goal' }).click();
    await page.getByRole('button', { name: 'Add milestone' }).click();
    await page.getByLabel('Milestone').fill('Hooks');
    await page.getByRole('button', { name: 'Save milestone' }).click();
    await page.getByRole('button', { name: 'Add task to Hooks' }).click();
    await page.getByLabel('Task', { exact: true }).fill('useEffect deep dive');
    await page.getByRole('button', { name: 'Save task' }).click();
    await page.getByRole('checkbox', { name: 'useEffect deep dive' }).check();
    await expect(page.getByRole('progressbar', { name: 'Learn React progress' })).toHaveAttribute(
      'aria-valuenow',
      '100',
    );

    // US4: manual study session, then complete it with actual time.
    await page.goto('/calendar');
    await page.getByRole('button', { name: 'Add study session' }).click();
    await page.getByLabel('Session title').fill('Practice integrals');
    await page.getByLabel('Start', { exact: true }).fill('18:00');
    await page.getByLabel('End', { exact: true }).fill('19:00');
    await page.getByRole('button', { name: 'Add session' }).click();
    const block = page.getByRole('button', { name: /Practice integrals,/ });
    await expect(block).toBeVisible();

    await page.getByRole('link', { name: 'Weekly' }).click();
    await expect(page).toHaveURL(/view=week/);
    await expect(page.getByText('Week workload')).toBeVisible();
    await page.getByRole('link', { name: 'Daily' }).click();

    await page.getByRole('button', { name: /Practice integrals,/ }).focus();
    await page.keyboard.press('Enter');
    await page.getByLabel('Status', { exact: true }).selectOption('completed');
    await page.getByLabel('Actual minutes studied').fill('50');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await page.reload();
    await expect(
      page.getByRole('button', { name: /Practice integrals,.*completed/ }),
    ).toBeVisible();

    // US5: dashboard reflects the work.
    await page.goto('/dashboard');
    await expect(page.getByText(/Studied 50m of 1h planned/)).toBeVisible();
    await expect(page.getByRole('link', { name: /Calculus II/ })).toBeVisible();

    // US1 #4: another student cannot read this course, via API or UI.
    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await register(otherPage, 'Omar');
    const res = await otherPage.request.get(`/api/courses/${courseId}`);
    expect(res.status()).toBe(404);
    await otherPage.goto('/courses');
    await expect(otherPage.getByText('Calculus II')).toHaveCount(0);
    await other.close();

    // Sign out returns to login and protects app routes.
    await page.getByRole('button', { name: 'Sign out' }).first().click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });

  test('all nine routes fit the viewport without horizontal scrolling', async ({ page }) => {
    await register(page, 'Layout');
    for (const route of [
      '/dashboard',
      '/calendar',
      '/calendar?view=week',
      '/courses',
      '/books',
      '/goals',
      '/exams',
      '/readiness',
      '/history',
      '/settings',
    ]) {
      await page.goto(route);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `${route} overflows horizontally`).toBeLessThanOrEqual(1);
    }
  });

  test('unauthenticated API calls are rejected', async ({ request }) => {
    const res = await request.get('/api/courses');
    expect(res.status()).toBe(401);
  });
});
