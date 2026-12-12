import { describe, expect, it } from "vitest";
import { actionSlotsOf, iconSlotsOf, makeItem, setIconSlot, topBarTrailingOf } from "./tokens";

describe("top app bar trailing icons", () => {
  it("offers three trailing slots and sets each", () => {
    const bar = makeItem("topAppBar");
    expect(iconSlotsOf(bar).map((s) => s.key)).toEqual(["icon", "icon2", "icon3", "icon4"]);
    expect(setIconSlot(bar, "icon3", "search")).toEqual({ icon3: "search" });
    expect(setIconSlot(bar, "icon4", "share")).toEqual({ icon4: "share" });
  });

  it("packs set icons from the right edge, icon2 always holding its place", () => {
    const bar = { ...makeItem("topAppBar"), icon2: null, icon4: "share" };
    expect(topBarTrailingOf(bar)).toEqual(["icon2", "icon4"]);
    expect(topBarTrailingOf({ ...bar, icon3: "search" })).toEqual(["icon2", "icon3", "icon4"]);
  });

  it("gives each set icon its own tap action slot", () => {
    const bar = { ...makeItem("topAppBar"), icon3: "search" };
    expect(actionSlotsOf(bar).map((s) => s.key)).toEqual(["icon", "icon2", "icon3"]);
  });
});

describe("a new menu from a tap", () => {
  it("is one of the parts a tap can make", async () => {
    const { newPartOf, NEW_PART_PREFIX } = await import("./tokens");
    expect(newPartOf({ to: NEW_PART_PREFIX + "menu", transition: "none" })).toBe("menu");
  });
});

describe("badges on icons", () => {
  it("offers the icons a badge can sit on, and names the badge in the prompt", async () => {
    const { badgePlacesOf } = await import("./tokens");
    const { buildPrompt } = await import("./prompt");
    const bar = { ...makeItem("topAppBar"), icon3: "shopping_cart", badges: { icon3: "3" } };
    expect(badgePlacesOf(bar).map((s) => s.key)).toContain("icon3");
    /* every icon a part shows, a button's and a FAB's too, but not a card's picture or a switch */
    expect(badgePlacesOf({ ...makeItem("button"), icon: "add" }).map((s) => s.key)).toEqual(["icon"]);
    expect(badgePlacesOf({ ...makeItem("fab"), icon: "edit" }).map((s) => s.key)).toEqual(["icon"]);
    expect(badgePlacesOf({ ...makeItem("card"), icon: "image" })).toEqual([]);
    expect(badgePlacesOf({ ...makeItem("listItem"), icon: "person", icon2: "x", switch: true }).map((s) => s.key)).toEqual(["icon"]);
    expect(badgePlacesOf({ ...makeItem("tabs"), tabs: [{ label: "A", icon: "home" }, { label: "B", icon: "" }] }).map((s) => s.key)).toEqual(["tab:0"]);
    const doc = {
      title: "Shop", brief: "", paletteKey: "purple", frame: "phone" as const, platform: "android" as const,
      theme: (await import("./tokens")).DEFAULT_THEME,
      frames: [{ id: "f", name: "Home", x: 0, y: 0 }],
      groups: [{ id: "g", x: 0, y: 0, axis: "x" as const, items: [bar] }],
    };
    expect(buildPrompt(doc, {}, undefined, "en")).toContain('a badge reading "3" on the shopping_cart icon button on the right');
  });
});

describe("a button's icon side", () => {
  it("names an icon after the label in the prompt", async () => {
    const { buildPrompt } = await import("./prompt");
    const { DEFAULT_THEME } = await import("./tokens");
    const btn = { ...makeItem("button"), label: "Next", icon: "arrow_forward", iconEnd: true };
    const doc = { title: "A", brief: "", paletteKey: "purple", frame: "phone" as const, platform: "android" as const, theme: DEFAULT_THEME, frames: [{ id: "f", name: "Home", x: 0, y: 0 }], groups: [{ id: "g", x: 0, y: 0, axis: "x" as const, items: [btn] }] };
    expect(buildPrompt(doc, {}, undefined, "en")).toContain("with a arrow_forward icon after the label");
  });
});
