import type { Page } from "@playwright/test";

/**
 * Tests start on low graphics (playwright.config.ts): without a GPU the full
 * picture takes most of a test. One about the picture itself asks for it back.
 */
export const fullGraphics = (page: Page) =>
  page.addInitScript(() => localStorage.removeItem("polytour.lowGraphics"));
