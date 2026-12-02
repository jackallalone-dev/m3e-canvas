/**
 * The four parts that sit over or beside the screen: the badge, the tooltip, the menu and the
 * side sheet.
 *
 * Locks in:
 *  - each is listed in the palette and starts with what it needs
 *  - its box: a badge and a plain tooltip take their text's width, a rich tooltip and a menu M3's
 *  - the corners: a side sheet rounds only the edge it comes in from
 *  - the prompt names each one
 */
import { describe, expect, it } from "vitest";
import { buildPrompt } from "./prompt";
import { estimatedWidth } from "./widths";
import {
  DEFAULT_THEME,
  KIND_ORDER,
  PALETTE_HIDDEN,
  PHONE_H,
  TOOLTIP_PLAIN_H,
  TOOLTIP_RICH_W,
  Doc,
  Item,
  baseRadii,
  connectSpecOf,
  isMeasured,
  isRichTooltip,
  makeItem,
  sizeOf,
} from "./tokens";

const docWith = (item: Item): Doc => ({
  title: "MyApp",
  brief: "",
  paletteKey: "purple",
  frame: "phone",
  platform: "android",
  theme: DEFAULT_THEME,
  frames: [{ id: "f", name: "Home", x: 0, y: 0 }],
  groups: [{ id: "g", x: 16, y: 100, axis: "x", items: [item] }],
});

describe("overlay parts", () => {
  it("are offered in the palette", () => {
    for (const k of ["badge", "tooltip", "menu", "sideSheet"] as const) {
      expect(KIND_ORDER).toContain(k);
      expect(PALETTE_HIDDEN).not.toContain(k);
    }
  });

  it("draws a badge as a dot without text and a pill with it", () => {
    const pill = makeItem("badge");
    expect(sizeOf(pill, {}).h).toBe(16);
    expect(sizeOf({ ...pill, label: "" }, {})).toEqual({ w: 16, h: 6 });
    expect(estimatedWidth({ ...pill, label: "" })).toBe(6);
    expect(estimatedWidth({ ...pill, label: "999+" })).toBeGreaterThan(16);
  });

  it("turns a tooltip rich once it has a body, and gives it M3's width", () => {
    const plain = makeItem("tooltip");
    expect(isRichTooltip(plain)).toBe(false);
    expect(isMeasured(plain)).toBe(true);
    expect(sizeOf(plain, { [plain.id]: 140 })).toEqual({ w: 140, h: TOOLTIP_PLAIN_H });
    const rich = { ...plain, supporting: "Saved items show up in your library." };
    expect(isRichTooltip(rich)).toBe(true);
    expect(isMeasured(rich)).toBe(false);
    expect(sizeOf(rich, {}).w).toBe(TOOLTIP_RICH_W);
    /* the subhead takes a line of its own; without one the body sits higher */
    expect(sizeOf(rich, {}).h).toBeGreaterThan(sizeOf({ ...rich, label: "" }, {}).h);
  });

  it("makes a menu as tall as its entries", () => {
    const menu = makeItem("menu");
    expect(menu.tabs?.length).toBe(4);
    expect(sizeOf(menu, {})).toEqual({ w: 200, h: 4 * 48 + 16 });
    expect(sizeOf({ ...menu, tabs: menu.tabs!.slice(0, 2) }, {}).h).toBe(2 * 48 + 16);
  });

  it("rounds only a side sheet's leading corners", () => {
    const sheet = makeItem("sideSheet");
    expect(sizeOf(sheet, {})).toEqual({ w: 320, h: PHONE_H });
    const r = baseRadii(sheet);
    expect(r.tr).toBe(0);
    expect(r.br).toBe(0);
    expect(r.tl).toBeGreaterThan(0);
    expect(r.bl).toBe(r.tl);
  });

  it("lets the author set the corners of any boxed part, one radius or each", () => {
    const map = { ...makeItem("map"), radiusTop: 0 };
    expect(baseRadii(map)).toEqual({ tl: 0, tr: 0, bl: 0, br: 0 });
    const dialog = { ...makeItem("dialog"), corners: { tl: 28, tr: 4, bl: 4, br: 28 } };
    expect(baseRadii(dialog)).toEqual({ tl: 28, tr: 4, bl: 4, br: 28 });
    /* one radius on a side sheet still leaves the edge it comes in from flush */
    expect(baseRadii({ ...makeItem("sideSheet"), radiusTop: 24 })).toEqual({ tl: 24, bl: 24, tr: 0, br: 0 });
    /* an icon button is round until given a radius, and keeps it at the ends of a run */
    const icon = makeItem("iconButton");
    expect(baseRadii(icon).tl).toBe(28);
    expect(baseRadii({ ...icon, radiusTop: 12 }).tl).toBe(12);
    expect(connectSpecOf({ ...icon, radiusTop: 12 })!.outer).toBe(12);
    expect(connectSpecOf({ ...icon, radiusTop: 4 })!.inner).toBe(4);
    expect(buildPrompt(docWith({ ...icon, radiusTop: 12 }), {}, undefined, "en")).toContain("(12dp corners)");
    expect(buildPrompt(docWith(map), {}, undefined, "en")).toContain("(0dp corners)");
    expect(buildPrompt(docWith(dialog), {}, undefined, "en")).toContain("4dp top-right");
  });

  it("names each one in the prompt", () => {
    expect(buildPrompt(docWith({ ...makeItem("badge"), label: "" }), {}, undefined, "en")).toContain("a small dot badge");
    expect(buildPrompt(docWith({ ...makeItem("tooltip"), label: "Copy" }), {}, undefined, "en")).toContain('a plain tooltip "Copy"');
    expect(buildPrompt(docWith({ ...makeItem("tooltip"), label: "Tip", supporting: "Body" }), {}, undefined, "en")).toContain("a rich tooltip");
    expect(buildPrompt(docWith(makeItem("menu")), {}, undefined, "en")).toContain("200dp-wide menu, drawn open, with 4 items");
    expect(buildPrompt(docWith(makeItem("sideSheet")), {}, undefined, "en")).toContain("side sheet headed");
    for (const lang of ["ja", "zh", "ko"] as const) expect(buildPrompt(docWith(makeItem("sideSheet")), {}, undefined, lang)).toContain("320×892dp");
  });
});
