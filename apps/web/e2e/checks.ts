import type { Locator, Page } from "@playwright/test";
import axe from "axe-core";
import sharp from "sharp";
import { expect } from "./fixtures";

// Checks that hold in any look: nothing here knows a color, a class or where a thing sits.

/** axe on the page as it is painted, contrast included. Text over a picture isn't judged. `except`: selectors to leave out. */
export async function expectNoViolations(page: Page, { except = [] as string[] } = {}) {
  await page.evaluate(axe.source);
  const violations = await page.evaluate(async (exclude) => {
    const run = (window as unknown as { axe: typeof axe }).axe;
    const { violations } = await run.run({ exclude }, { resultTypes: ["violations"] });
    return violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
  }, except);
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

/**
 * Text against the pixels really behind it, pictures included, which axe leaves out. The page is
 * photographed with its text gone, and each line of text is held to its worst spot: 4.5 to 1.
 */
export async function expectContrast(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  const texts = await page.evaluate(() => {
    const found: { text: string; color: string; x: number; y: number; w: number; h: number }[] = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const node = walk.currentNode;
      const el = node.parentElement!;
      const text = node.textContent!.trim();
      if (!text || el.closest("[inert], :disabled, .maplibregl-map, script, style, .sr-only")) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        // Scrolled away or under something else, in part or whole.
        const showing = [r.top + 1, r.top + r.height / 2, r.bottom - 1].every((y) => el.contains(document.elementFromPoint(r.x + r.width / 2, y)));
        if (!showing) continue;
        const x = Math.max(0, r.x), y = Math.max(0, r.y);
        const w = Math.min(innerWidth, r.right) - x, h = Math.min(innerHeight, r.bottom) - y;
        if (w > 1 && h > 1) found.push({ text: text.slice(0, 40), color: getComputedStyle(el).color, x, y, w, h });
      }
    }
    return found;
  });
  expect(texts.length, "lines of text found").toBeGreaterThan(3);
  const png = await page.screenshot({ scale: "css", style: "* { color: transparent !important; text-decoration-color: transparent !important; }" });
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const light = (rgb: ArrayLike<number>) => [0.2126, 0.7152, 0.0722].reduce((sum, k, i) => {
    const c = rgb[i] / 255;
    return sum + k * (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  }, 0);
  const faint = texts.flatMap(({ text, color, x, y, w, h }) => {
    const ink = light(color.match(/[\d.]+/g)!.map(Number));
    let worst = 21;
    for (let py = Math.ceil(y); py < Math.floor(y + h); py++) {
      for (let px = Math.ceil(x); px < Math.floor(x + w); px++) {
        const i = (py * info.width + px) * 3;
        const behind = light(data.subarray(i, i + 3));
        worst = Math.min(worst, (Math.max(ink, behind) + 0.05) / (Math.min(ink, behind) + 0.05));
      }
    }
    return worst < 4.5 ? [`"${text}" ${worst.toFixed(2)}`] : [];
  });
  expect(faint, "text too faint on what's behind it").toEqual([]);
}
