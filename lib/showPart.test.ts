/**
 * A tap that brings up a part on its own screen: a list item's icon opening a menu, a button
 * opening a dialog.
 *
 * Locks in:
 *  - a list item's icons are places of their own to send a tap from; a trailing switch is not
 *  - the parts brought up are found from the part itself and from any place on it
 *  - the check accepts "show:" with a part's id, and the prompt names the part
 *  - on the canvas each such part stays out of sight until it or what opens it is selected
 */
import { describe, expect, it } from "vitest";
import { buildPrompt } from "./prompt";
import { checkDesign } from "./check";
import { DEFAULT_THEME, Doc, Item, SHOW_PREFIX, actionSlotsOf, dormantParts, makeItem, shownPartOf, shownParts } from "./tokens";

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

  it("keeps each part out of sight on the canvas until it or what opens it is selected", () => {
    const hidden = (sel: string[]) => [...dormantParts(doc.groups, {}, sel).items].sort();
    expect(hidden([])).toEqual(["d1", "m1"]);
    expect(hidden(["b1"])).toEqual(["m1"]);
    expect(hidden(["r1"])).toEqual(["d1"]);
    expect(hidden(["d1"])).toEqual(["m1"]);
    expect(hidden(["b1", "r1"])).toEqual([]);
    /* a part that opens nothing wakes nothing */
    expect(hidden(["nope"])).toEqual(["d1", "m1"]);
  });
});
