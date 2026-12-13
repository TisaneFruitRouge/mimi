// Run with node --experimental-strip-types --test scripts/appearance.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import { accents, defaults, parseAppearance, themes } from "../apps/desktop/src/features/appearance/themes.ts";

test("saved appearance survives a reload, including a hidden background", () => {
  for (const theme of Object.keys(themes)) {
    for (const mode of ["system", "light", "dark"]) {
      for (const accent of ["auto", ...Object.keys(accents)]) {
        const choice = { theme, mode, accent, strength: 0 };
        assert.deepEqual(parseAppearance(JSON.stringify(choice)), choice);
      }
    }
  }
});

test("bad or obsolete preferences fall back independently", () => {
  for (const raw of [null, "null", "{", "{}", '{"theme":"__proto__","accent":"toString","strength":"100"}']) {
    assert.deepEqual(parseAppearance(raw), defaults);
  }
  assert.deepEqual(parseAppearance('{"theme":"unknown","mode":"dark","strength":150}'), {
    ...defaults, mode: "dark", strength: 100,
  });
  assert.equal(parseAppearance('{"strength":-20}').strength, 0);
});

function luminance(hex) {
  const [r, g, b] = hex.match(/\w\w/g).map((pair) => {
    const channel = parseInt(pair, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(text, background) {
  const a = luminance(text);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

test("all themes support small text and every accent override in either mode", () => {
  for (const theme of Object.values(themes)) {
    for (const mode of ["light", "dark"]) {
      const { canvas, surface, ink } = theme[mode];
      for (const background of [canvas, surface]) {
        assert.ok(contrast(ink, background) >= 4.5, `${theme.name} ${mode} text on ${background}`);
        for (const [accent, [fill, deep]] of Object.entries(accents)) {
          const link = mode === "dark" ? fill : deep;
          assert.ok(contrast(link, background) >= 4.5, `${theme.name} ${mode} ${accent} on ${background}`);
        }
      }
    }
  }
});

test("saved landscapes retain mode, accent and intensity with their new artwork", () => {
  for (const [previous, theme] of Object.entries({
    alpine: "opal", coast: "tide", dunes: "ember", blossom: "silk", orchard: "canopy", skyline: "prism",
  })) {
    const saved = { theme: previous, mode: "dark", accent: "coral", strength: 45 };
    assert.deepEqual(parseAppearance(JSON.stringify(saved)), { ...saved, theme });
  }
});

test("every abstract theme has local artwork and a smaller gallery image for both modes", () => {
  const base = new URL("../apps/desktop/src/features/appearance/artwork/", import.meta.url);
  for (const theme of Object.keys(themes)) {
    if (theme === "classic") continue;
    for (const mode of ["light", "dark"]) {
      const file = `${theme}-${mode}.webp`;
      const full = readFileSync(new URL(file, base));
      const preview = readFileSync(new URL(`previews/${file}`, base));
      assert.equal(full.toString("ascii", 8, 12), "WEBP");
      assert.equal(preview.toString("ascii", 8, 12), "WEBP");
      assert.ok(preview.length < full.length, file);
    }
  }
});
