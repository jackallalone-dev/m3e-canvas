import { describe, expect, it } from "vitest";
import { baseRadii, iconSlotsOf, makeItem, type Item } from "./tokens";
import { checkDesign } from "./check";
import { isProject } from "./project";

const field = (patch: Partial<Item> = {}): Item => ({ ...makeItem("textField"), ...patch });

describe("text field options", () => {
  it("rounds only the top corners of a filled field, also with a radius the author set", () => {
    expect(baseRadii(field({ variant: "filled" }))).toMatchObject({ bl: 0, br: 0 });
    expect(baseRadii(field({ variant: "filled", radiusTop: 12 }))).toEqual({ tl: 12, tr: 12, bl: 0, br: 0 });
    expect(baseRadii(field({ variant: "outlined", radiusTop: 12 }))).toEqual({ tl: 12, tr: 12, bl: 12, br: 12 });
  });

  it("offers a leading and a trailing icon", () => {
    expect(iconSlotsOf(field()).map((s) => s.key)).toEqual(["icon", "icon2"]);
  });

  it("rejects a text, state or status of the wrong type", () => {
    const doc = (patch: Record<string, unknown>) => ({ groups: [{ id: "g", x: 0, y: 0, axis: "y", items: [{ ...field(), ...patch }] }], frames: [] });
    expect(checkDesign(doc({ text: "hi", state: "readOnly", status: "warning" })).errors).toEqual([]);
    expect(isProject(doc({ text: "hi", state: "readOnly", status: "warning" }))).toBe(true);
    expect(checkDesign(doc({ text: 3 })).errors.map((p) => p.path)).toContain("groups[0].items[0].text");
    expect(checkDesign(doc({ status: "danger" })).errors.map((p) => p.path)).toContain("groups[0].items[0].status");
    expect(isProject(doc({ text: 3 }))).toBe(false);
    expect(isProject(doc({ state: "off" }))).toBe(false);
  });
});

describe("text field styles", () => {
  it("gives an underlined field square corners, whatever radius was set", () => {
    expect(baseRadii(field({ variant: "text", radiusTop: 12 }))).toEqual({ tl: 0, tr: 0, bl: 0, br: 0 });
  });
});

describe("states and statuses", () => {
  it("draws a status part from a scheme whose primary roles are the status's colours", async () => {
    const { paletteOf, statusPalette, statusTones } = await import("./tokens");
    const p = paletteOf("purple");
    expect(statusPalette(field(), p)).toBe(p);
    const err = statusPalette(field({ status: "error" }), p);
    expect([err.primary, err.onPrimary, err.primaryContainer]).toEqual([p.error, p.onError, p.errorContainer]);
    expect(statusPalette(field({ status: "success" }), p).primary).toBe(statusTones("success", p)[0]);
  });

  it("makes disabled parts and read-only fields inert, and nothing else", async () => {
    const { isInert } = await import("./tokens");
    expect(isInert(field({ state: "disabled" }))).toBe(true);
    expect(isInert(field({ state: "readOnly" }))).toBe(true);
    expect(isInert({ ...makeItem("button"), state: "readOnly" })).toBe(false);
    expect(isInert(field())).toBe(false);
  });
});
