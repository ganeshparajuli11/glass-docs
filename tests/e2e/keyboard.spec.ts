import { expect, test, type Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

/** Things a keyboard or screen reader user depends on and a mouse never shows. */

async function samplePdf(name: string, pageCount: number) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i += 1) doc.addPage([300, 400]);
  return {
    name,
    mimeType: "application/pdf",
    buffer: Buffer.from(await doc.save()),
  };
}

const fileInput = (page: Page) => page.locator("input[type=file]");

test("the first Tab offers a skip link that jumps past the header", async ({ page }) => {
  await page.goto("/tools/merge-pdf");
  await expect(fileInput(page)).toBeAttached();

  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();

  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("main :focus")).toHaveCount(1);
});

test("the file picker shows a focus ring", async ({ page }) => {
  await page.goto("/tools/merge-pdf");
  await expect(fileInput(page)).toBeAttached();
  const label = page.getByText("Choose files", { exact: true });
  await expect(label).toHaveCSS("outline-style", "none");

  await fileInput(page).focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(fileInput(page)).toBeFocused();
  await expect(label).toHaveCSS("outline-style", "solid");
});

test("reordering pages keeps focus on the page being moved", async ({ page }) => {
  await page.goto("/tools/reorder-pages");
  await fileInput(page).setInputFiles(await samplePdf("three.pdf", 3));

  const later = page.getByRole("button", { name: "Move page 1 later" });
  await later.focus();
  await page.keyboard.press("Enter");
  await expect(later).toBeFocused();
  await expect(
    page.locator("[aria-live=polite]", { hasText: "Page 1 moved to position 2 of 3" }),
  ).toBeAttached();

  // The second press reaches the end, where "later" is disabled.
  await page.keyboard.press("Enter");
  await expect(later).toBeDisabled();
  await expect(page.getByRole("button", { name: "Move page 1 earlier" })).toBeFocused();
  await expect(
    page.getByRole("list", { name: "Document pages" }).getByRole("listitem"),
  ).toContainText(["Page 2", "Page 3", "Page 1"]);
});

test("deleting pages moves focus to a page that is still there", async ({ page }) => {
  await page.goto("/tools/delete-pages");
  await fileInput(page).setInputFiles(await samplePdf("three.pdf", 3));

  await page.getByRole("button", { name: "Delete page 2" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Delete page 3" })).toBeFocused();

  // One page has to stay, so its button is disabled and the list takes focus.
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Delete page 1" })).toBeDisabled();
  await expect(page.getByRole("list", { name: "Document pages" })).toBeFocused();
});

test("reordering files keeps focus on the file being moved", async ({ page }) => {
  await page.goto("/tools/merge-pdf");
  await fileInput(page).setInputFiles([
    await samplePdf("a.pdf", 1),
    await samplePdf("b.pdf", 1),
  ]);

  await page.getByRole("button", { name: "Move a.pdf down" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Move a.pdf up" })).toBeFocused();
});

test("removing files moves focus to the next one, then to the file picker", async ({ page }) => {
  await page.goto("/tools/merge-pdf");
  await fileInput(page).setInputFiles([
    await samplePdf("a.pdf", 1),
    await samplePdf("b.pdf", 1),
  ]);

  await page.getByRole("button", { name: "Remove a.pdf" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Remove b.pdf" })).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(page.getByRole("list", { name: "Selected files" })).toHaveCount(0);
  await expect(fileInput(page)).toBeFocused();
});

test.describe("header menus from the keyboard", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("Escape inside a menu returns to the button that opened it", async ({ page }) => {
    await page.goto("/");
    const trigger = page.locator("header").getByRole("button", { name: "Calculators" });
    await trigger.click();
    await page.keyboard.press("Tab");
    await expect(trigger).not.toBeFocused();

    await page.keyboard.press("Escape");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
  });

  test("tabbing out of the menu closes it", async ({ page }) => {
    await page.goto("/");
    const header = page.locator("header");
    const trigger = header.getByRole("button", { name: "Calculators" });
    await trigger.click();
    await header.getByRole("link", { name: "About" }).focus();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");

    await page.keyboard.press("Tab");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
});
