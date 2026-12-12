import { describe, expect, it } from "vitest";
import { checkDesign } from "./check";
import { setGlobalLang } from "./i18n";
import { isProject } from "./project";
import { buildPrompt } from "./prompt";
import { PHONE_H, PHONE_W, framePresetOf, framePresetPatch, frameRadius, makeItem, PHONE_R, type Doc, type Frame, type Item } from "./tokens";

const card = (patch: Partial<Item> = {}): Item => ({ ...makeItem("card"), id: "c", ...patch });
const doc = (item: Record<string, unknown>, frame: Partial<Frame> = {}): Doc =>
  ({ groups: [{ id: "g", x: 16, y: 100, axis: "y", items: [item] }], frames: [{ id: "f", name: "Home", x: 0, y: 0, ...frame }], frame: "phone", paletteKey: "purple", title: "", brief: "" }) as unknown as Doc;

describe("effects any part can take", () => {
  it("accepts the ranges and refuses what falls outside them", () => {
    const good = { ...card(), elevation: 5, opacity: 40, borderWidth: 2, borderColor: "primary" };
    expect(isProject(doc(good))).toBe(true);
    expect(checkDesign(doc(good)).errors).toEqual([]);
    for (const bad of [{ elevation: 6 }, { elevation: 1.5 }, { opacity: 101 }, { borderWidth: 9 }, { borderColor: "pink" }]) {
      const d = doc({ ...card(), ...bad });
      expect(isProject(d)).toBe(false);
      expect(checkDesign(d).errors.map((p) => p.path)).toContain(`groups[0].items[0].${Object.keys(bad)[0]}`);
    }
  });

  it("writes the effects into the prompt", () => {
    setGlobalLang("en");
    const text = buildPrompt(doc(card({ elevation: 3, opacity: 50, borderWidth: 2, borderColor: "error" })), {}, undefined, "en");
    expect(text).toContain("elevation level 3");
    expect(text).toContain("50% opacity");
    expect(text).toContain("a 2dp error border");
  });
});

describe("landscape phone screens", () => {
  it("swaps the phone's measures and keeps its rounded glass", () => {
    const f: Frame = { id: "f", name: "", x: 0, y: 0, ...framePresetPatch("landscape") };
    expect([f.w, f.h]).toEqual([PHONE_H, PHONE_W]);
    expect(framePresetOf(f)).toBe("landscape");
    expect(frameRadius(f)).toBe(PHONE_R);
  });

  it("gives a landscape screen its size in the prompt", () => {
    setGlobalLang("en");
    const text = buildPrompt(doc(card(), framePresetPatch("landscape")), {}, undefined, "en");
    expect(text).toContain(`landscape phone ${PHONE_H}×${PHONE_W}`);
  });
});

describe("text alignment", () => {
  it("gives a text part with a width that width, and the prompt its alignment", async () => {
    const { isMeasured, sizeOf } = await import("./tokens");
    const text: Item = { ...makeItem("text"), id: "t", label: "Hi", textWidth: 200, textAlign: "center" };
    expect(isMeasured(text)).toBe(false);
    expect(sizeOf(text, {}).w).toBe(200);
    expect(isMeasured({ ...text, textWidth: undefined })).toBe(true);
    setGlobalLang("en");
    expect(buildPrompt(doc(text), {}, undefined, "en")).toContain("200dp wide, centered");
    expect(isProject(doc({ ...text, textWidth: -1 }))).toBe(false);
  });
});

describe("tab rows", () => {
  it("grows to 64dp with icons, reads its style from the variant, and says so in the prompt", async () => {
    const { sizeOf, tabStyleOf, TABS_ICON_H } = await import("./tokens");
    const tabs: Item = { ...makeItem("tabs"), id: "t", tabs: [{ icon: "home", label: "Home" }, { icon: "", label: "Saved" }], variant: "tonal", radiusTop: 16 };
    expect(sizeOf(tabs, {}).h).toBe(TABS_ICON_H);
    expect(sizeOf({ ...tabs, tabs: [{ icon: "", label: "A" }, { icon: "", label: "B" }] }, {}).h).toBe(48);
    expect(tabStyleOf(tabs)).toBe("pill");
    expect(tabStyleOf({ ...tabs, variant: "filled" })).toBe("primary");
    setGlobalLang("en");
    const text = buildPrompt(doc(tabs), {}, undefined, "en");
    expect(text).toContain("pill style");
    expect(text).toContain("icons over the labels (home, -)");
    expect(text).toContain("16dp top corners");
  });
});

describe("parts carried by a sheet", () => {
  it("hides what lies on the sheet with it, whatever the list order, but not what opens it", async () => {
    const { carriedBy, SHOW_PREFIX } = await import("./tokens");
    const sheet: Item = { ...makeItem("bottomSheet"), id: "sheet", size: 412, size2: 300 };
    const opener: Item = { ...makeItem("button"), id: "open", action: { to: SHOW_PREFIX + "sheet", transition: "fade" } };
    const under: Item = { ...makeItem("button"), id: "under" };
    const on: Item = { ...makeItem("button"), id: "on" };
    const g = (id: string, it: Item, y: number) => ({ id, x: 16, y, axis: "x" as const, items: [it] });
    const groups = [g("gu", under, 650), { id: "gs", x: 0, y: 592, axis: "y" as const, items: [sheet] }, g("go", opener, 700), g("gon", on, 640)];
    const carried = carriedBy(groups, new Set(["sheet"]), {});
    expect(carried.get("gon")).toBe("sheet");
    expect(carried.get("gu")).toBe("sheet");
    const { paintOrder } = await import("./tokens");
    /* the sheet covers the button that opens it, and what lies on it comes up with it */
    expect(paintOrder(groups, {}).map((x) => x.id)).toEqual(["go", "gs", "gu", "gon"]);
    expect(carried.has("go")).toBe(false);
    expect(carried.has("gs")).toBe(false);
  });
});

describe("new overlays and dropping onto them", () => {
  it("reads the new-part targets and the motion an overlay comes in with", async () => {
    const { newPartOf, overlayMotion, NEW_PART_PREFIX } = await import("./tokens");
    expect(newPartOf({ to: NEW_PART_PREFIX + "dialog", transition: "fade" })).toBe("dialog");
    expect(newPartOf({ to: NEW_PART_PREFIX + "button", transition: "fade" })).toBeNull();
    const sheet: Item = { ...makeItem("bottomSheet"), id: "sheet", size: 412, size2: 300 };
    expect(overlayMotion(sheet, {}).transform).toBe("translateY(300px)");
    expect(overlayMotion(makeItem("dialog"), {}, true)).toEqual({ transform: "none", opacity: 0 });
  });
});

describe("dropping a group", () => {
  it("brings it to the front, unless it is the background of what it landed on", async () => {
    const { raiseDropped, liftToTop } = await import("./tokens");
    const btn = (id: string, x: number, y: number) => ({ id: "g" + id, x, y, axis: "x" as const, items: [{ ...makeItem("button"), id }] });
    const box = { id: "gbox", x: 0, y: 0, axis: "y" as const, items: [{ ...makeItem("box"), id: "box", size: 400, size2: 300 }] };
    const groups = [btn("a", 10, 10), btn("b", 20, 20), box];
    expect(raiseDropped(groups, new Set(["ga"]), {}).map((g) => g.id)).toEqual(["gb", "gbox", "ga"]);
    /* the box holds both buttons: dropped, it stays behind them */
    expect(raiseDropped([box, ...groups.slice(0, 2)], new Set(["gbox"]), {}).map((g) => g.id)).toEqual(["gbox", "ga", "gb"]);
    expect(liftToTop(groups, new Set(["ga"])).map((g) => g.id)).toEqual(["gb", "gbox", "ga"]);
  });
});

describe("nodes", () => {
  it("puts a group on the smallest container its centre lies on, and carries it along", async () => {
    const { parentsOf, childrenOf, descendantsOf, paintOrder, carriedBy } = await import("./tokens");
    const sheet = { id: "gs", x: 0, y: 400, axis: "y" as const, items: [{ ...makeItem("bottomSheet"), id: "sheet", size: 412, size2: 492 }] };
    const card = { id: "gc", x: 16, y: 450, axis: "y" as const, items: [{ ...makeItem("card"), id: "card", size: 380, size2: 200 }] };
    /* hangs over the card's edge, but its centre is on it */
    const text = { id: "gt", x: 300, y: 470, axis: "x" as const, items: [{ ...makeItem("text"), id: "t", label: "Juan Dela Cruz", textWidth: 160 }] };
    const away = { id: "ga", x: 16, y: 100, axis: "x" as const, items: [{ ...makeItem("button"), id: "a" }] };
    const groups = [text, card, away, sheet];
    const parents = parentsOf(groups, {});
    expect(parents.get("gt")).toBe("card");
    expect(parents.get("gc")).toBe("sheet");
    expect(parents.has("ga")).toBe(false);
    expect(childrenOf(groups, {}).get("gs")).toEqual(["gc"]);
    expect(descendantsOf(groups, "gs", {})).toEqual(["gc", "gt"]);
    expect(paintOrder(groups, {}).map((g) => g.id)).toEqual(["ga", "gs", "gc", "gt"]);
    /* hidden with the sheet two levels up */
    expect(carriedBy(groups, new Set(["sheet"]), {}).get("gt")).toBe("sheet");
  });

  it("draws a side sheet over the parts listed after it", async () => {
    const { paintOrder } = await import("./tokens");
    const side = { id: "gs", x: 100, y: 0, axis: "y" as const, items: [{ ...makeItem("sideSheet"), id: "side" }] };
    const later = { id: "gb", x: 16, y: 100, axis: "x" as const, items: [{ ...makeItem("button"), id: "b" }] };
    expect(paintOrder([side, later], {}).map((g) => g.id)).toEqual(["gb", "gs"]);
  });
});

describe("nesting from the Layers panel", () => {
  it("moves a group onto a container, under what is on it, and lets it out again", async () => {
    const { nestOffset, parentsOf } = await import("./tokens");
    const sheet = { id: "gs", x: 0, y: 400, axis: "y" as const, items: [{ ...makeItem("bottomSheet"), id: "sheet", size: 412, size2: 492 }] };
    const tabs = { id: "gt", x: 16, y: 430, axis: "x" as const, items: [{ ...makeItem("button"), id: "t" }] };
    const btn = { id: "gb", x: 16, y: 100, axis: "x" as const, items: [{ ...makeItem("button"), id: "b" }] };
    const groups = [sheet, tabs, btn];
    const off = nestOffset(groups, "gb", "sheet", {}, 892)!;
    const moved = groups.map((g) => (g.id === "gb" ? { ...g, x: g.x + off.dx, y: g.y + off.dy } : g));
    expect(parentsOf(moved, {}).get("gb")).toBe("sheet");
    /* below the part already on the sheet, not on top of it */
    expect(moved[2].y).toBeGreaterThan(430);
    const out = nestOffset(moved, "gb", null, {}, 892)!;
    const back = moved.map((g) => (g.id === "gb" ? { ...g, x: g.x + out.dx, y: g.y + out.dy } : g));
    expect(parentsOf(back, {}).has("gb")).toBe(false);
    /* the sheet does not fit on the button */
    expect(nestOffset(groups, "gs", "b", {}, 892)).toBeNull();
  });
});
