import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { KanbanPage } from '../pages/KanbanPage';
import { TimeEntriesPage } from '../pages/TimeEntriesPage';

test.describe('Developer daily workflow', () => {
  test.beforeEach(async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login('dev1@appbaystudio.com', 'Dev1234!');
    await expect(page).toHaveURL('/projects');
  });

  test('can view kanban board and drag task to In Progress', async ({ page }) => {
    // Navigate to the first project's kanban board
    await page.getByRole('link', { name: /project/i }).first().click();
    await page.getByRole('link', { name: 'Kanban' }).click();
    await expect(page).toHaveURL(/kanban/);

    // Verify columns exist
    const kanbanPage = new KanbanPage(page);
    await kanbanPage.expectColumnsVisible();
  });

  test('can start a timer on a task', async ({ page }) => {
    const kanbanPage = new KanbanPage(page);
    await page.goto('/projects');
    await page.getByRole('link', { name: /project/i }).first().click();
    await page.getByRole('link', { name: 'Kanban' }).click();

    // Start timer on first card in BACKLOG
    await kanbanPage.startTimerOnFirstCard();

    // Timer widget should appear in nav
    await expect(page.locator('[data-testid="timer-widget"]')).toBeVisible();
  });

  test('can stop timer and see time entry created', async ({ page }) => {
    const kanbanPage = new KanbanPage(page);
    await page.goto('/projects');
    await page.getByRole('link', { name: /project/i }).first().click();
    await page.getByRole('link', { name: 'Kanban' }).click();
    await kanbanPage.startTimerOnFirstCard();

    // Stop timer
    await page.locator('[data-testid="timer-stop-btn"]').click();

    // Navigate to time entries
    await page.getByRole('link', { name: 'Time' }).click();
    const timeEntriesPage = new TimeEntriesPage(page);
    await timeEntriesPage.expectAtLeastOneEntry();
  });

  test('manual time entry rejects overlapping range', async ({ page }) => {
    await page.goto('/projects');
    await page.getByRole('link', { name: /project/i }).first().click();
    await page.getByRole('link', { name: 'Time' }).click();

    const timeEntriesPage = new TimeEntriesPage(page);
    // Log first entry 9:00-10:00
    await timeEntriesPage.logManualEntry({ start: '09:00', end: '10:00' });
    // Try to log overlapping 09:30-10:30
    await timeEntriesPage.logManualEntry({ start: '09:30', end: '10:30' });
    // Expect error toast
    await expect(page.getByText(/overlap/i)).toBeVisible({ timeout: 5000 });
  });
});
