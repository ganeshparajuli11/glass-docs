import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * WCAG 2.x AA contrast for the design tokens. Reads the real stylesheet, so a
 * colour tweak that makes small print unreadable fails here instead of
 * shipping to every page.
 */

type Rgb = [number, number, number];

const css = readFileSync(
  new URL("../../src/app/globals.css", import.meta.url),
  "utf8",
);

function tokens(selector: string): Map<string, string> {
  const start = css.indexOf(`\n${selector} {`);
  const block = css.slice(start, css.indexOf("\n}", start));
  return new Map(
    [...block.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]),
  );
}

function parse(value: string): { rgb: Rgb; alpha: number } {
  if (value.startsWith("#")) {
    const rgb = [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16));
    return { rgb: rgb as Rgb, alpha: 1 };
  }
  const [r, g, b, alpha = 1] = value.match(/[\d.]+/g)!.map(Number);
  return { rgb: [r, g, b], alpha };
}

function over(top: string, below: Rgb): Rgb {
  const { rgb, alpha } = parse(top);
  return rgb.map((v, i) => v * alpha + below[i] * (1 - alpha)) as Rgb;
}

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const AA = 4.5;

describe.each([
  ["light", ":root"],
  ["dark", ".dark"],
])("%s theme text contrast", (_name, selector) => {
  const t = tokens(selector);
  const get = (name: string) => {
    const value = t.get(name);
    if (!value) throw new Error(`${name} is not defined in ${selector}`);
    return value;
  };
  const base = parse(get("--bg-base")).rgb;
  // The glass card where the background glow behind it is strongest.
  const glassOnGlow = over(
    get("--glass-soft-bg"),
    over(get("--aurora-a"), base),
  );
  const surfaces: [string, Rgb][] = [
    ["page", base],
    ["reading card", over(get("--solid-reading-bg"), base)],
    ["glass card over the glow", glassOnGlow],
  ];

  it.each(["--fg", "--fg-muted", "--fg-subtle", "--accent", "--success", "--warning", "--error"])(
    "%s is readable on every surface",
    (name) => {
      for (const [surface, background] of surfaces) {
        expect(
          contrast(parse(get(name)).rgb, background),
          `${name} on ${surface}`,
        ).toBeGreaterThanOrEqual(AA);
      }
    },
  );

  it.each(["success", "warning", "error"])(
    "--%s is readable on its own tinted panel",
    (name) => {
      for (const [surface, background] of surfaces) {
        const panel = over(get(`--${name}-soft`), background);
        expect(
          contrast(parse(get(`--${name}`)).rgb, panel),
          `--${name} on its panel on ${surface}`,
        ).toBeGreaterThanOrEqual(AA);
      }
    },
  );

  it("button text is readable on the accent colour", () => {
    const label = parse(get("--accent-contrast")).rgb;
    for (const name of ["--accent", "--accent-hover"]) {
      expect(contrast(label, parse(get(name)).rgb), name).toBeGreaterThanOrEqual(AA);
    }
  });
});
