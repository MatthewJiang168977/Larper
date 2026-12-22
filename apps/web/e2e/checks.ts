import type { Locator, Page } from "@playwright/test";
import axe from "axe-core";
import { expect } from "./fixtures";

// Checks that hold in any look: nothing here knows a color, a class or where a thing sits.

/** axe on the page as it is painted, contrast included. Text over a picture isn't judged. */
export async function expectNoViolations(page: Page) {
  await page.evaluate(axe.source);
  const violations = await page.evaluate(async () => {
    const run = (window as unknown as { axe: typeof axe }).axe;
    const { violations } = await run.run(document, { resultTypes: ["violations"] });
    return violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
  });
  expect(violations).toEqual([]);
}

/**
 * Tab, from the top of the page, reaches these controls in this order, and each shows that it
 * has focus. Other controls may come between them.
 */
export async function expectTabOrder(page: Page, controls: Record<string, Locator>) {
  for (const control of Object.values(controls)) await expect(control).toBeVisible();
  const reached: string[] = [];
  const unmarked: string[] = [];
  const names = Object.keys(controls);
  for (let presses = 0; presses < 30 && reached.length < names.length; presses++) {
    await page.keyboard.press("Tab");
    for (const name of names) {
      const focus = await controls[name].evaluate((el) => {
        if (el !== document.activeElement) return null;
        const style = getComputedStyle(el);
        return { marked: (style.outlineStyle !== "none" && style.outlineWidth !== "0px") || style.boxShadow !== "none" };
      });
      if (!focus) continue;
      reached.push(name);
      if (!focus.marked) unmarked.push(name);
    }
  }
  expect(reached, "tab order").toEqual(names);
  expect(unmarked, "focused with nothing to show it").toEqual([]);
}

/** The screen never scrolls sideways, and each control is inside it and big enough to tap. */
export async function expectFits(page: Page, controls: Locator[]) {
  const width = page.viewportSize()!.width;
  expect(await page.evaluate(() => document.documentElement.scrollWidth), "page width").toBeLessThanOrEqual(width);
  for (const control of controls) {
    await expect(control).toBeVisible();
    // Retried: a re-render can swap the element between finding and measuring it.
    await expect(async () => {
      const box = await control.boundingBox();
      expect(box, `${control} has no box`).not.toBeNull();
      expect(box!.x, `${control} off the left`).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width, `${control} off the right`).toBeLessThanOrEqual(width);
      // Rounded: layout lands on fractions of a pixel.
      expect(Math.round(box!.height), `${control} height`).toBeGreaterThanOrEqual(44);
      expect(Math.round(box!.width), `${control} width`).toBeGreaterThanOrEqual(44);
    }).toPass({ timeout: 5_000 });
  }
}
