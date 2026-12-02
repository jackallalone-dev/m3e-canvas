"use client";

import { Frame, Palette, STATUS_BAR_H, frameSizeOf, getSystemNav, navInset, onToken, showsSystemBars } from "@/lib/tokens";
import { Icon } from "./M3Node";

/** The phone's own chrome over a screen: the status bar along the top and, along the foot of the
 *  device, the gesture handle or the three navigation buttons. It is drawn over the app the way
 *  an edge-to-edge app is, in the screen's own ink, and takes no pointer, so the parts under it
 *  stay pressable. A screen the app runs full screen shows neither. */
export function SystemBars({ frame, p }: { frame: Frame; p: Palette }) {
  if (!showsSystemBars(frame)) return null;
  const ink = onToken(frame.bg ?? "surface", p);
  const bg = p[frame.bg ?? "surface"];
  const inset = navInset();
  const buttons = getSystemNav() === "buttons";
  return (
    <div aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 5, color: ink }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: STATUS_BAR_H, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 16px", fontSize: 13, fontWeight: 500, boxSizing: "border-box" }}>
        <span>9:30</span>
        <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <Icon name="signal_cellular_alt" size={16} fill />
          <Icon name="wifi" size={16} fill />
          <Icon name="battery_full" size={16} fill />
        </span>
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: frameSizeOf(frame).h - inset,
          height: inset,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: buttons ? 72 : 0,
          /* Android lays a light scrim behind the three buttons so they read over any app */
          background: buttons ? `color-mix(in srgb, ${bg} 85%, transparent)` : undefined,
        }}
      >
        {buttons ? (
          <>
            <span style={{ display: "inline-flex", transform: "rotate(-90deg)" }}>
              <Icon name="change_history" size={20} />
            </span>
            <Icon name="circle" size={20} />
            <Icon name="crop_square" size={20} />
          </>
        ) : (
          <span style={{ width: 108, height: 4, borderRadius: 2, background: ink, opacity: 0.6 }} />
        )}
      </div>
    </div>
  );
}
