import { Page, expect } from '@playwright/test';

export class KanbanPage {
  constructor(private readonly page: Page) {}

  async expectColumnsVisible() {
    await expect(this.page.getByText('Backlog')).toBeVisible();
    await expect(this.page.getByText('In Progress')).toBeVisible();
    await expect(this.page.getByText('In Review')).toBeVisible();
    await expect(this.page.getByText('Done')).toBeVisible();
  }

  async startTimerOnFirstCard() {
    // Click start timer button on the first kanban card
    const firstCard = this.page.locator('[data-testid="kanban-card"]').first();
    await firstCard.hover();
    await firstCard.locator('[data-testid="start-timer-btn"]').click();
  }

  async dragCardToColumn(cardTitle: string, targetColumn: string) {
    const card = this.page.locator(`[data-testid="kanban-card"]`).filter({ hasText: cardTitle });
    const column = this.page.locator(`[data-testid="kanban-column-${targetColumn}"]`);
    await card.dragTo(column);
  }
}
