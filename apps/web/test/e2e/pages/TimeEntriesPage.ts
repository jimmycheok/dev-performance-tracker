import { Page, expect } from '@playwright/test';

export class TimeEntriesPage {
  constructor(private readonly page: Page) {}

  async expectAtLeastOneEntry() {
    await expect(this.page.locator('table tbody tr').first()).toBeVisible({ timeout: 5000 });
  }

  async logManualEntry(params: { start: string; end: string; description?: string }) {
    await this.page.getByRole('button', { name: /log time/i }).click();
    // Fill time entry form
    const today = new Date().toISOString().split('T')[0];
    await this.page.getByLabel(/date/i).fill(today);
    await this.page.getByLabel(/start time/i).fill(params.start);
    await this.page.getByLabel(/end time/i).fill(params.end);
    if (params.description) {
      await this.page.getByLabel(/description/i).fill(params.description);
    }
    await this.page.getByRole('button', { name: /save|submit/i }).click();
  }
}
