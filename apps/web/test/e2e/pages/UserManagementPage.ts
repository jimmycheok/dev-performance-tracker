import { Page, expect } from '@playwright/test';

export class UserManagementPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto('/users');
    await expect(this.page.getByRole('heading', { name: /users/i })).toBeVisible();
  }

  async createUser(params: { name: string; email: string; role: string }) {
    await this.page.getByRole('button', { name: /add user/i }).click();
    await this.page.getByLabel('Name').fill(params.name);
    await this.page.getByLabel('Email').fill(params.email);
    await this.page.getByRole('radio', { name: new RegExp(params.role, 'i') }).click();
    await this.page.getByRole('button', { name: /create|invite/i }).click();
    await expect(this.page.getByText(params.name)).toBeVisible({ timeout: 5000 });
  }
}
