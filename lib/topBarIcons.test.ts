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
