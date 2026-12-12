/**
 * A tap that brings up a part on its own screen: a list item's icon opening a menu, a button
 * opening a dialog.
 *
 * Locks in:
 *  - a list item's icons are places of their own to send a tap from; a trailing switch is not
 *  - the parts brought up are found from the part itself and from any place on it
 *  - the check accepts "show:" with a part's id, and the prompt names the part
 */
import { describe, expect, it } from "vitest";
import { buildPrompt } from "./prompt";
import { checkDesign } from "./check";
import { DEFAULT_THEME, Doc, Item, SHOW_PREFIX, actionSlotsOf, hiddenOnCanvas, makeItem, paintOrder, parentsOf, settleDropped, shownPartOf, shownParts } from "./tokens";

const menu: Item = { ...makeItem("menu"), id: "m1" };
const dialog: Item = { ...makeItem("dialog"), id: "d1", label: "Delete?" };
const row: Item = { ...makeItem("listItem"), id: "r1", icon2: "more_vert", actions: { icon2: { to: SHOW_PREFIX + "m1", transition: "none" } } };
const button: Item = { ...makeItem("button"), id: "b1", action: { to: SHOW_PREFIX + "d1", transition: "none" } };

const doc: Doc = {
  title: "MyApp",
  brief: "",
  paletteKey: "purple",
  frame: "phone",
  platform: "android",
  theme: DEFAULT_THEME,
  frames: [{ id: "f", name: "Home", x: 0, y: 0 }],
  groups: [
    { id: "g1", x: 16, y: 100, axis: "y", items: [row] },
    { id: "g2", x: 16, y: 200, axis: "x", items: [button] },
    { id: "g3", x: 200, y: 140, axis: "x", items: [menu] },
    { id: "g4", x: 50, y: 300, axis: "x", items: [dialog] },
  ],
};

describe("bringing up a part on the same screen", () => {
  it("gives a list item's icons places of their own, but not a trailing switch", () => {
    expect(actionSlotsOf(row).map((s) => s.key)).toEqual(["icon", "icon2"]);
    expect(actionSlotsOf({ ...row, switch: true }).map((s) => s.key)).toEqual(["icon"]);
  });

  it("finds what each tap brings up", () => {
    expect(shownPartOf(button.action)).toBe("d1");
    expect(shownPartOf({ to: "f", transition: "slide" })).toBeNull();
    expect([...shownParts([row, button, menu])].sort()).toEqual(["d1", "m1"]);
  });

  it("passes the check, and fails it for a part that is not there", () => {
    expect(checkDesign(doc).errors.concat(checkDesign(doc).warnings).some((p) => p.message.includes("show:"))).toBe(false);
    const broken = { ...doc, groups: [{ ...doc.groups[1], items: [{ ...button, action: { to: SHOW_PREFIX + "nope", transition: "none" as const } }] }] };
    expect(checkDesign(broken).warnings.some((p) => p.message.includes("show:"))).toBe(true);
  });

  it("names the part a tap opens in the prompt", () => {
    const out = buildPrompt(doc, {}, undefined, "en");
    expect(out).toContain('opens the "Delete?" dialog on this screen');
    expect(out).toContain("opens the menu on this screen");
  });

  it("shows and hides a plain part, in place, tap after tap", () => {
    const card: Item = { ...makeItem("card"), id: "c1", label: "Details" };
    const chip: Item = { ...makeItem("button"), id: "b2", action: { to: SHOW_PREFIX + "c1", transition: "none" } };
    const withCard: Doc = { ...doc, groups: [...doc.groups, { id: "g5", x: 16, y: 400, axis: "x", items: [chip] }, { id: "g6", x: 16, y: 460, axis: "x", items: [card] }] };
    expect(checkDesign(withCard).warnings.some((p) => p.message.includes("show:"))).toBe(false);
    expect(buildPrompt(withCard, {}, undefined, "en")).toContain('shows or hides the "Details" card on this screen');
  });

  it("keeps a plain part out of sight on the canvas until it or what shows it is selected", () => {
    const fab: Item = { ...makeItem("fab"), id: "fab1", action: { to: SHOW_PREFIX + "nb", transition: "none" } };
    const extra: Item = { ...makeItem("button"), id: "nb" };
    const groups = [{ id: "a", x: 0, y: 0, axis: "x" as const, items: [fab] }, { id: "b", x: 0, y: 100, axis: "x" as const, items: [extra] }];
    expect([...hiddenOnCanvas(groups, new Set(), {})]).toEqual(["nb"]);
    expect(hiddenOnCanvas(groups, new Set(["fab1"]), {}).size).toBe(0);
    expect(hiddenOnCanvas(groups, new Set(["nb"]), {}).size).toBe(0);
    /* a dialog and a menu hide the same way, and a list item's icon that opens the menu wakes it */
    expect([...hiddenOnCanvas(doc.groups, new Set(), {})].sort()).toEqual(["d1", "m1"]);
    expect([...hiddenOnCanvas(doc.groups, new Set(["r1"]), {})]).toEqual(["d1"]);
  });

  it("leaves a part dropped on a hidden side sheet loose on the screen, and puts it on a sheet in sight", () => {
    const opener: Item = { ...makeItem("iconButton"), id: "ib", action: { to: SHOW_PREFIX + "side", transition: "none" } };
    const side: Item = { ...makeItem("sideSheet"), id: "side", size: 300, size2: 800 };
    const dropped: Item = { ...makeItem("button"), id: "x" };
    const groups = [
      { id: "go", x: 0, y: 0, axis: "x" as const, items: [opener] },
      { id: "gs", x: 100, y: 0, axis: "y" as const, items: [side] },
      { id: "gx", x: 600, y: 300, axis: "x" as const, items: [dropped] },
    ];
    /* what is hidden as the drag begins, off the sheet */
    const hidden = hiddenOnCanvas(groups, new Set(["x"]), {});
    expect(hidden.has("side")).toBe(true);
    const landed = groups.map((g) => (g.id === "gx" ? { ...g, x: 150 } : g));
    const settled = settleDropped(landed, new Set(["gx"]), hidden, {});
    expect(settled.find((g) => g.id === "gx")?.loose).toBe(true);
    expect(parentsOf(settled, {}).has("gx")).toBe(false);
    /* loose, it no longer hides with the sheet */
    expect(hiddenOnCanvas(settled, new Set(), {}).has("x")).toBe(false);
    /* dropped again with the sheet in sight, it goes on it */
    const onSheet = settleDropped(settled, new Set(["gx"]), new Set(), {});
    expect(onSheet.find((g) => g.id === "gx")?.loose).toBeUndefined();
    expect(parentsOf(onSheet, {}).get("gx")).toBe("side");
  });
});

describe("a list item's stepper", () => {
  it("counts between 0 and 99, takes no icon slot, and is named in the prompt", async () => {
    const { stepCount } = await import("./tokens");
    expect(stepCount(1, -1)).toBe(0);
    expect(stepCount(0, -1)).toBe(0);
    expect(stepCount(99, 1)).toBe(99);
    const line: Item = { ...makeItem("listItem"), id: "l1", label: "Latte", icon2: "delete", stepper: true, count: 11 };
    expect(actionSlotsOf(line).some((s) => s.key === "icon2")).toBe(false);
    const withLine: Doc = { ...doc, groups: [...doc.groups, { id: "g9", x: 16, y: 500, axis: "y", items: [line] }] };
    expect(buildPrompt(withLine, {}, undefined, "en")).toContain("a trailing quantity stepper (a − button, the count 11, a + button");
  });
});

describe("a list and a grid swapping places", () => {
  it("knows the part swapped out, checks it, and names the swap", async () => {
    const { swappedParts } = await import("./tokens");
    const list: Item = { ...makeItem("box"), id: "list" };
    const grid: Item = { ...makeItem("box"), id: "grid" };
    const swit: Item = { ...makeItem("iconButton"), id: "sw", icon: "grid_view", toggle: { icon: "view_list" }, action: { to: SHOW_PREFIX + "grid", transition: "none", hide: "list" } };
    expect([...swappedParts([swit])]).toEqual(["list"]);
    const d: Doc = { ...doc, groups: [{ id: "a", x: 0, y: 0, axis: "x", items: [swit] }, { id: "b", x: 0, y: 100, axis: "x", items: [list] }, { id: "c", x: 0, y: 100, axis: "x", items: [grid] }] };
    expect(checkDesign(d).warnings.concat(checkDesign(d).errors).some((p) => p.path.endsWith(".hide"))).toBe(false);
    const broken: Doc = { ...d, groups: [{ ...d.groups[0], items: [{ ...swit, action: { ...swit.action!, hide: "nope" } }] }, ...d.groups.slice(1)] };
    expect(checkDesign(broken).warnings.concat(checkDesign(broken).errors).some((p) => p.path.endsWith(".hide"))).toBe(true);
    expect(buildPrompt(d, {}, undefined, "en")).toContain("in place of the box");
  });
});

describe("a box as a view", () => {
  it("draws a box under the parts it does not hold, and puts a part dropped on a hidden box on it", () => {
    const box: Item = { ...makeItem("box"), id: "bx", size: 380, size2: 200 };
    const sw: Item = { ...makeItem("iconButton"), id: "sw", action: { to: SHOW_PREFIX + "bx", transition: "none" } };
    /* wider than the box: not on it, yet listed before it */
    const wide: Item = { ...makeItem("text"), id: "t", label: "x", textWidth: 400 };
    const groups = [
      { id: "gw", x: 0, y: 120, axis: "x" as const, items: [wide] },
      { id: "gb", x: 16, y: 100, axis: "y" as const, items: [box] },
      { id: "gs", x: 0, y: 0, axis: "x" as const, items: [sw] },
    ];
    expect(paintOrder(groups, {}).map((g) => g.id).indexOf("gb")).toBeLessThan(paintOrder(groups, {}).map((g) => g.id).indexOf("gw"));
    const card: Item = { ...makeItem("button"), id: "c" };
    const dropped = [...groups, { id: "gc", x: 100, y: 150, axis: "x" as const, items: [card] }];
    const settled = settleDropped(dropped, new Set(["gc"]), new Set(["bx"]), {});
    expect(settled.find((g) => g.id === "gc")?.loose).toBeUndefined();
    expect(parentsOf(settled, {}).get("gc")).toBe("bx");
  });
});
