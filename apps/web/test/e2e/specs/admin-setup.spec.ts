import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { UserManagementPage } from '../pages/UserManagementPage';

test.describe('Super Admin setup flow', () => {
  test.beforeEach(async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login('admin@appbaystudio.com', 'Admin1234!');
    await expect(page).toHaveURL('/projects');
  });

  test('can create a Developer user', async ({ page }) => {
    const userPage = new UserManagementPage(page);
    await userPage.goto();
    await userPage.createUser({
      name: 'E2E Test Dev',
      email: `e2etest-${Date.now()}@appbaystudio.com`,
      role: 'DEVELOPER',
    });
    await expect(page.getByText('E2E Test Dev')).toBeVisible();
  });

  test('can create a HIGH worth project', async ({ page }) => {
    await page.goto('/projects');
    await page.getByRole('button', { name: /create project/i }).click();
    await page.getByLabel('Name').fill('E2E Test Project');
    await page.getByRole('radio', { name: /high/i }).click();
    await page.getByRole('button', { name: /create/i }).last().click();
    await expect(page.getByText('E2E Test Project')).toBeVisible();
    // HIGH badge visible (red)
    await expect(page.getByText('HIGH').first()).toBeVisible();
  });

  test('developer cannot access users page', async ({ page }) => {
    // Login as developer instead
    await page.goto('/login');
    const loginPage = new LoginPage(page);
    await loginPage.login('dev1@appbaystudio.com', 'Dev1234!');
    await page.goto('/users');
    // Should redirect away or show 403
    await expect(page).not.toHaveURL('/users');
  });
});
