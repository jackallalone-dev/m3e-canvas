/**
 * A button or icon button asked to open a menu, and the look a FAB wears while its menu is open.
 *
 * Locks in:
 *  - asking for a menu gives the button entries, and it drops a sheet the way a split button does
 *  - open, it is as tall as the button, the gap and the sheet; near the foot of a screen it rises
 *  - the prompt says what opens and, for a FAB, the look it takes while open
 */
import { describe, expect, it } from "vitest";
import { buildPrompt } from "./prompt";
import { checkDesign } from "./check";
import {
  DEFAULT_THEME,
  Doc,
  Item,
  SPLIT_MENU_SHEET_GAP,
  buttonMenu,
  dropsMenu,
  fabOpen,
  makeItem,
  menuOpen,
  menuOpenIcon,
  menuPatch,
  opensMenu,
  sizeOf,
  splitMenuHeight,
  splitMenuRisesAt,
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

describe("a button that opens a menu", () => {
  for (const kind of ["button", "iconButton"] as const) {
    it(`gives a ${kind} entries and a sheet that drops under it`, () => {
      const base = makeItem(kind);
      expect(buttonMenu(base)).toBe(false);
      const withMenu = { ...base, ...menuPatch(base, true) } as Item;
      expect(withMenu.tabs?.length).toBeGreaterThan(0);
      expect(buttonMenu(withMenu)).toBe(true);
      expect(dropsMenu(withMenu)).toBe(true);
      expect(opensMenu(withMenu)).toBe(true);
      const open = { ...withMenu, [fabOpen]: true } as Item;
      expect(menuOpen(open)).toBe(true);
      expect(sizeOf(open, {}).h).toBe(sizeOf(withMenu, {}).h + SPLIT_MENU_SHEET_GAP + splitMenuHeight(withMenu));
      /* near the foot of a phone screen the sheet rises instead */
      const frame = { id: "f", name: "", x: 0, y: 0 };
      expect(splitMenuRisesAt(withMenu, 100, frame)).toBe(false);
      expect(splitMenuRisesAt(withMenu, 800, frame)).toBe(true);
    });
  }

  it("opens nothing once its entries are all gone", () => {
    const b = makeItem("button");
    expect(buttonMenu({ ...b, ...menuPatch(b, true), tabs: [] } as Item)).toBe(false);
  });

  it("says so in the prompt", () => {
    const b = makeItem("iconButton");
    const out = buildPrompt(docWith({ ...b, ...menuPatch(b, true) } as Item), {}, undefined, "en");
    expect(out).toContain("tapping it opens a menu of 4 items");
    const styled = buildPrompt(docWith({ ...b, ...menuPatch(b, true), openIcon: "close", openVariant: "filled" } as Item), {}, undefined, "en");
    expect(styled).toContain("shows the close icon and turns filled");
  });

  it("shows close on a FAB and its own icon on a button unless told otherwise", () => {
    expect(menuOpenIcon(makeItem("fab"))).toBe("close");
    expect(menuOpenIcon({ ...makeItem("fab"), openIcon: "expand_less" })).toBe("expand_less");
    const b = { ...makeItem("iconButton"), icon: "more_vert" };
    expect(menuOpenIcon(b)).toBe("more_vert");
    expect(menuOpenIcon({ ...b, openIcon: null })).toBeNull();
  });
});

describe("a FAB's look while its menu is open", () => {
  it("is named in the prompt, checked, and dropped with the menu", () => {
    const f = makeItem("fab");
    const fab = { ...f, ...menuPatch(f, true), variant: "tonal", openVariant: "filled" } as Item;
    expect(buildPrompt(docWith(fab), {}, undefined, "en")).toContain("while the menu is open");
    expect(checkDesign(docWith({ ...fab, openVariant: "neon" as never })).errors.some((p) => p.path.endsWith("openVariant"))).toBe(true);
    expect({ ...fab, ...menuPatch(fab, false) }.openVariant).toBeUndefined();
  });
});

describe("a split button's menu near the screen's end", () => {
  it("hangs from the button's end edge on the right half of the screen", async () => {
    const { splitMenuEndsAt, makeItem } = await import("./tokens");
    const split = makeItem("splitButton");
    const frame = { id: "f", name: "Home", x: 0, y: 0 };
    expect(splitMenuEndsAt(split, 300, 100, frame)).toBe(true);
    expect(splitMenuEndsAt(split, 16, 100, frame)).toBe(false);
    expect(splitMenuEndsAt(split, 300, 100, null)).toBe(false);
  });
});
