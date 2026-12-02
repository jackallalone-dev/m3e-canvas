/**
 * The phone's own bars: the status bar, and the gesture handle or the three buttons under the app.
 *
 * Locks in:
 *  - a navigation bar reaches down behind whichever navigation the device has
 *  - a phone screen shows the bars unless it runs full screen; a desktop window never does
 *  - the theme keeps only the non-default choice, and the prompt says what was chosen
 */
import { afterEach, describe, expect, it } from "vitest";
import { buildPrompt } from "./prompt";
import { DEFAULT_THEME, DESKTOP_H, DESKTOP_W, Doc, makeItem, normalizeTheme, setGlobalNav, showsSystemBars, sizeOf } from "./tokens";

afterEach(() => setGlobalNav(undefined));

const doc = (over: Partial<Doc> = {}): Doc => ({
  title: "MyApp",
  brief: "",
  paletteKey: "purple",
  frame: "phone",
  platform: "android",
  theme: DEFAULT_THEME,
  frames: [{ id: "f", name: "Home", x: 0, y: 0 }],
  groups: [{ id: "g", x: 16, y: 100, axis: "x", items: [makeItem("text")] }],
  ...over,
});

describe("system bars", () => {
  it("grows a navigation bar's inset with three-button navigation", () => {
    const nav = makeItem("bottomNav");
    expect(sizeOf(nav, {}).h).toBe(80 + 24);
    setGlobalNav("buttons");
    expect(sizeOf(nav, {}).h).toBe(80 + 48);
  });

  it("shows the bars on a phone screen unless it runs full screen", () => {
    expect(showsSystemBars({ id: "a", name: "", x: 0, y: 0 })).toBe(true);
    expect(showsSystemBars({ id: "a", name: "", x: 0, y: 0, fullScreen: true })).toBe(false);
    expect(showsSystemBars({ id: "a", name: "", x: 0, y: 0, w: DESKTOP_W, h: DESKTOP_H })).toBe(false);
  });

  it("keeps only the non-default navigation in the theme", () => {
    expect(normalizeTheme({ systemNav: "buttons" }).systemNav).toBe("buttons");
    expect("systemNav" in normalizeTheme({ systemNav: "gesture" })).toBe(false);
    expect("systemNav" in normalizeTheme({ systemNav: "nonsense" as never })).toBe(false);
  });

  it("tells the builder how the device navigates and which screens are full screen", () => {
    expect(buildPrompt(doc(), {}, undefined, "en")).toContain("gesture navigation");
    const out = buildPrompt(doc({ theme: { ...DEFAULT_THEME, systemNav: "buttons" }, frames: [{ id: "f", name: "Game", x: 0, y: 0, fullScreen: true }] }), {}, undefined, "en");
    expect(out).toContain("3-button navigation");
    expect(out).toContain('Show "Game" full screen');
    expect(buildPrompt(doc({ platform: "web" }), {}, undefined, "en")).not.toContain("gesture navigation");
  });
});
