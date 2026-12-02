"use client";

import { ReactNode, useMemo, useState } from "react";
import { Reorder, useDragControls } from "motion/react";
import { CONTAINER_KINDS, Frame, Group, Item, KIND_SPEC, Palette, childrenOf, descendantsOf, explodeGroup, frameIconOf, parentsOf } from "@/lib/tokens";
import { Icon } from "./M3Node";
import { Select } from "./ui";
import { Lang, KIND_TEXT, t, useLang } from "@/lib/i18n";

/* Rows never animate their size: opening a row only adds rows under it, so
 * nothing stretches. Only the drag itself moves.
 *
 * The panel is a tree with two kinds of level. A z level lists what is drawn on
 * top of what, front first: the runs of a screen, and the runs hidden inside a
 * free group. A run level lists the parts of one connected run in reading order
 * (left to right, top to bottom). Every level is reordered by dragging the
 * handle; the page turns the new order back into a group. */

function nameOf(it: Item, lang: Lang) {
  const spec = KIND_SPEC[it.kind];
  const noun = KIND_TEXT[lang][it.kind]?.noun ?? spec.label;
  return it.label.trim() || (it.kind === "iconButton" || it.kind === "fab" ? (it.icon ?? noun) : noun);
}

function runLabel(g: Group, lang: Lang) {
  const first = g.items[0];
  const noun = KIND_TEXT[lang][first.kind]?.noun ?? KIND_SPEC[first.kind].label;
  return g.free ? `${t("group", lang)} × ${g.items.length}` : g.items.length > 1 ? `${noun} × ${g.items.length}` : nameOf(first, lang);
}

function Row({
  id,
  p,
  depth,
  icon,
  label,
  on,
  onSelect,
  open,
  onToggle,
  locked,
  onLock,
  onDragging,
  children,
  target,
  dropOn,
  onDragAt,
}: {
  id: string;
  p: Palette;
  depth: number;
  icon: ReactNode;
  label: string;
  on: boolean;
  onSelect: (add: boolean) => void;
  /** set when the row can open to show what it holds */
  open?: boolean;
  onToggle?: () => void;
  /** the group's lock, so the row shows which state it is in */
  locked?: boolean;
  /** flips the group's lock; set only on a whole group's row */
  onLock?: () => void;
  onDragging: (dragging: boolean) => void;
  children?: ReactNode;
  /** the container part this row stands for, so another row can be dropped onto it */
  target?: string;
  /** another row is being held over this one, to be put on it */
  dropOn?: boolean;
  /** the pointer while this row is dragged, and where it was let go */
  onDragAt?: (x: number, y: number, done: boolean) => void;
}) {
  const lang = useLang();
  const controls = useDragControls();
  const h = depth === 0 ? 40 : 36;
  const at = (e: MouseEvent | TouchEvent | PointerEvent, done: boolean) => {
    const pt = "clientX" in e ? e : e.changedTouches?.[0];
    if (pt) onDragAt?.(pt.clientX, pt.clientY, done);
  };
  return (
    <Reorder.Item value={id} data-layer-row={id} layout="position" transition={{ layout: { duration: 0 } }} dragListener={false} dragControls={controls} onDragStart={() => onDragging(true)} onDrag={(e) => at(e, false)} onDragEnd={(e) => { onDragging(false); at(e, true); }} style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: 4, position: "relative" }}>
      <div
        data-layer-target={target}
        data-layer-depth={depth}
        style={{
          outline: dropOn ? `2px solid ${p.primary}` : undefined,
          outlineOffset: -2,
          display: "flex",
          alignItems: "center",
          gap: 6,
          height: h,
          padding: "0 6px 0 2px",
          marginLeft: depth * 14,
          borderRadius: depth === 0 ? 14 : 12,
          background: on ? p.secondaryContainer : depth === 0 ? p.surfaceContainerLow : p.surface,
          color: on ? p.onSecondaryContainer : p.onSurface,
          userSelect: "none",
        }}
      >
        <span
          onPointerDown={(e) => {
            e.preventDefault();
            controls.start(e);
          }}
          style={{ cursor: "grab", color: p.outline, display: "grid", placeItems: "center", width: depth === 0 ? 24 : 20, height: h, touchAction: "none" }}
        >
          <Icon name="drag_indicator" size={18} />
        </span>
        <button
          onClick={(e) => onSelect(e.shiftKey)}
          style={{
            flex: 1,
            minWidth: 0,
            height: h,
            display: "flex",
            alignItems: "center",
            gap: 8,
            border: "none",
            background: "transparent",
            color: "inherit",
            cursor: "pointer",
            padding: 0,
            textAlign: "left",
          }}
        >
          <span style={{ display: "inline-flex", gap: 2, color: on ? p.onSecondaryContainer : p.primary }}>{icon}</span>
          <span style={{ fontSize: 12, fontWeight: depth === 0 ? 600 : 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
        </button>
        {onLock && (
          <button
            onClick={onLock}
            title={t(locked ? "unlock" : "lock", lang)}
            aria-label={t(locked ? "unlock" : "lock", lang)}
            aria-pressed={!!locked}
            className="m3-press"
            style={{ width: 28, height: 28, borderRadius: 14, border: "none", background: "transparent", color: locked ? (on ? p.onSecondaryContainer : p.primary) : p.outline, cursor: "pointer", padding: 0, display: "grid", placeItems: "center", flex: "0 0 auto" }}
          >
            <Icon name={locked ? "lock" : "lock_open"} size={20} fill={locked} />
          </button>
        )}
        {onToggle && (
          <button
            onClick={onToggle}
            title={t(open ? "hideParts" : "showParts", lang)}
            aria-expanded={open}
            className="m3-press"
            style={{ width: 28, height: 28, borderRadius: 14, border: "none", background: "transparent", color: on ? p.onSecondaryContainer : p.onSurfaceVariant, cursor: "pointer", padding: 0, display: "grid", placeItems: "center", flex: "0 0 auto" }}
          >
            <span style={{ display: "inline-flex", transform: open ? "rotate(90deg)" : "none", transition: "transform 160ms" }}>
              <Icon name="chevron_right" size={20} />
            </span>
          </button>
        )}
      </div>
      {open && children}
    </Reorder.Item>
  );
}

/** One reorderable level: drag the handles; `values` is the shown order. */
function Level({ values, onReorder, children }: { values: string[]; onReorder: (next: string[]) => void; children: ReactNode }) {
  return (
    <Reorder.Group axis="y" values={values} onReorder={onReorder} style={{ display: "flex", flexDirection: "column", gap: 4, padding: 0, margin: 0 }}>
      {children}
    </Reorder.Group>
  );
}

/** the parts of one connected run, in reading order */
function RunParts({
  run,
  p,
  depth,
  sel,
  onSelect,
  onReorder,
  onDragging,
}: {
  run: Group;
  p: Palette;
  depth: number;
  sel: Set<string>;
  onSelect: (itemIds: string[], add: boolean) => void;
  /** the run's parts in a new reading order */
  onReorder: (ids: string[]) => void;
  onDragging: (dragging: boolean) => void;
}) {
  const lang = useLang();
  const ids = run.items.map((it) => it.id);
  return (
    <Level values={ids} onReorder={onReorder}>
      {run.items.map((it) => (
        <Row
          key={it.id}
          id={it.id}
          p={p}
          depth={depth}
          icon={<Icon name={KIND_SPEC[it.kind].paletteIcon} size={16} />}
          label={nameOf(it, lang)}
          on={sel.has(it.id)}
          onSelect={(add) => onSelect([it.id], add)}
          onDragging={onDragging}
        />
      ))}
    </Level>
  );
}

/** The z-order of one screen, top layer first, reordered by dragging the handles.
 *  A connected run opens to its parts in reading order; a free group opens to the
 *  runs it holds, front first, and each of those opens in turn. */
export function LayersPanel({
  p,
  frames,
  frameId,
  onFrame,
  groups,
  widths,
  selectedIds,
  onSelect,
  onReorder,
  onToggleLock,
  onReorderItems,
  onDragging,
  onNest,
}: {
  p: Palette;
  frames: Frame[];
  frameId: string | null;
  onFrame: (id: string) => void;
  /** the runs on the chosen frame, in canvas order (bottom first) */
  groups: Group[];
  widths: Record<string, number>;
  selectedIds: string[];
  /** `add` is set when Shift was held, to extend the selection */
  onSelect: (itemIds: string[], add: boolean) => void;
  /** new order, top layer first */
  onReorder: (topFirst: string[]) => void;
  /** flips a group's lock from its row's lock icon */
  onToggleLock: (groupId: string) => void;
  /** a group's parts in a new order: back to front for a free group, reading order for a run */
  onReorderItems: (groupId: string, ids: string[]) => void;
  /** a drag on any level starting or ending, so the page can record one undo step for the whole drag */
  onDragging: (dragging: boolean) => void;
  /** a group's row dropped onto a container's row (the container part's id), or out to the top level (null) */
  onNest: (groupId: string, into: string | null) => void;
}) {
  const lang = useLang();
  const topFirst = useMemo(() => [...groups].reverse(), [groups]);
  /* the tree: a group put on a container is listed under it, not beside it */
  const parents = useMemo(() => parentsOf(groups, widths), [groups, widths]);
  const kids = useMemo(() => childrenOf(groups, widths, parents), [groups, widths, parents]);
  const byGroup = new Map(groups.map((g) => [g.id, g]));
  const roots = topFirst.filter((g) => !parents.has(g.id));
  const ids = roots.map((g) => g.id);
  /** the whole list, top first, with one level's order replaced: each group comes after
   *  (above) what it is on, so the panel's order and the canvas's agree */
  const fullOrder = (level: string[], next: string[]): string[] => {
    const swap = new Map(level.map((id, i) => [id, next[i]]));
    const out: string[] = [];
    const walk = (id: string) => {
      const under = [...(kids.get(id) ?? [])].reverse().map((k) => swap.get(k) ?? k);
      for (const k of under) walk(k);
      out.push(id);
    };
    for (const r of ids.map((id) => swap.get(id) ?? id)) walk(r);
    return out;
  };
  const sel = new Set(selectedIds);
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set());
  const toggle = (id: string) =>
    setOpenIds((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  /** the runs hidden in a free group, front first, and the flat back-to-front list they make */
  const freeRuns = (g: Group) => [...explodeGroup(g, widths)].reverse();
  const flatten = (runsTopFirst: Group[]) => [...runsTopFirst].reverse().flatMap((r) => r.items.map((it) => it.id));

  const groupBody = (g: Group, depth: number) => {
    if (!g.free) {
      return <RunParts run={g} p={p} depth={depth} sel={sel} onSelect={onSelect} onReorder={(order) => onReorderItems(g.id, order)} onDragging={onDragging} />;
    }
    const runs = freeRuns(g);
    const runIds = runs.map((r) => r.id);
    const byId = new Map(runs.map((r) => [r.id, r]));
    const reorderRuns = (next: string[]) => onReorderItems(g.id, flatten(next.map((id) => byId.get(id)).filter((r): r is Group => !!r)));
    return (
      <Level values={runIds} onReorder={reorderRuns}>
        {runs.map((r) => {
          const many = r.items.length > 1;
          const open = many && openIds.has(r.id);
          return (
            <Row
              key={r.id}
              id={r.id}
              p={p}
              depth={depth}
              icon={r.items.slice(0, 3).map((it, k) => <Icon key={k} name={KIND_SPEC[it.kind].paletteIcon} size={16} />)}
              label={runLabel(r, lang)}
              on={r.items.some((it) => sel.has(it.id))}
              onSelect={(add) => onSelect(r.items.map((it) => it.id), add)}
              open={many ? open : undefined}
              onToggle={many ? () => toggle(r.id) : undefined}
              onDragging={onDragging}
            >
              <RunParts
                run={r}
                p={p}
                depth={depth + 1}
                sel={sel}
                onSelect={onSelect}
                onDragging={onDragging}
                onReorder={(order) => {
                  /* the run's members take each other's places in the list; every other part keeps its own */
                  const members = new Set(r.items.map((it) => it.id));
                  let k = 0;
                  onReorderItems(
                    g.id,
                    g.items.map((it) => (members.has(it.id) ? order[k++] : it.id)),
                  );
                }}
              />
            </Row>
          );
        })}
      </Level>
    );
  };

  /* the container row a dragged row is held over, lit up to say it will go there */
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  /** what a row dragged to (x, y) would be put on: a container's row, or the top level (null)
   *  when it is held over a top-level row or the empty space under the list; undefined for no change */
  const dropAt = (g: Group, x: number, y: number): string | null | undefined => {
    const mine = new Set([g.id, ...descendantsOf(groups, g.id, widths)]);
    for (const el of document.elementsFromPoint(x, y)) {
      const row = el.closest("[data-layer-row]") as HTMLElement | null;
      if (row && mine.has(row.dataset.layerRow ?? "")) continue;
      const target = (el as HTMLElement).dataset?.layerTarget;
      if (target) return target === parents.get(g.id) || g.items.some((it) => it.id === target) ? undefined : target;
      if ((el as HTMLElement).dataset?.layerDepth === "0" || (el as HTMLElement).dataset?.layerRoot !== undefined) return parents.has(g.id) ? null : undefined;
    }
    return undefined;
  };
  const dragAt = (g: Group) => (x: number, y: number, done: boolean) => {
    const to = dropAt(g, x, y);
    if (!done) return setDropTarget(to ?? null);
    setDropTarget(null);
    if (to !== undefined) onNest(g.id, to);
  };

  /** a group's row: what it holds inside itself (a run's parts, a free group's runs), then the
   *  groups put on it, front first, each a row of its own */
  const layerRow = (g: Group, depth: number): ReactNode => {
    const on = [...(kids.get(g.id) ?? [])].reverse().map((k) => byGroup.get(k)).filter((x): x is Group => !!x);
    const inner = g.free || g.items.length > 1;
    const canOpen = inner || on.length > 0;
    const open = canOpen && openIds.has(g.id);
    const onIds = on.map((x) => x.id);
    return (
      <Row
        key={g.id}
        id={g.id}
        p={p}
        depth={depth}
        icon={g.free ? <Icon name="group_work" size={18} /> : g.items.slice(0, 3).map((it, k) => <Icon key={k} name={KIND_SPEC[it.kind].paletteIcon} size={18} />)}
        label={runLabel(g, lang)}
        on={g.items.some((it) => sel.has(it.id))}
        onSelect={(add) => onSelect(g.items.map((it) => it.id), add)}
        open={canOpen ? open : undefined}
        onToggle={canOpen ? () => toggle(g.id) : undefined}
        locked={g.locked}
        onLock={() => onToggleLock(g.id)}
        onDragging={onDragging}
        target={g.items.find((it) => CONTAINER_KINDS.includes(it.kind))?.id}
        dropOn={!!dropTarget && g.items.some((it) => it.id === dropTarget)}
        onDragAt={dragAt(g)}
      >
        {inner && groupBody(g, depth + 1)}
        {on.length > 0 && (
          <Level values={onIds} onReorder={(next) => onReorder(fullOrder(onIds, next))}>
            {on.map((x) => layerRow(x, depth + 1))}
          </Level>
        )}
      </Row>
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      {frames.length > 1 && (
        /* the screen whose layers are listed, picked from a dropdown the way a tap's target is */
        <div style={{ padding: "12px 12px 4px", flex: "0 0 auto" }}>
          <Select
            options={frames.map((f) => ({ key: f.id, label: f.name || t("screen", lang), icon: frameIconOf(f) }))}
            value={frameId && frames.some((f) => f.id === frameId) ? frameId : frames[0].id}
            onChange={onFrame}
            p={p}
            label={t("screens", lang)}
          />
        </div>
      )}
      <div className="no-scrollbar" data-layer-root style={{ flex: 1, overflowY: "auto", padding: "8px 10px 12px" }}>
        {topFirst.length === 0 ? (
          <div style={{ padding: 24, textAlign: "center", color: p.outline, fontSize: 12 }}>
            <Icon name="layers_clear" size={32} />
            <div style={{ marginTop: 8 }}>{t("noLayers", lang)}</div>
          </div>
        ) : (
          <Level values={ids} onReorder={(next) => onReorder(fullOrder(ids, next))}>
            {roots.map((g) => layerRow(g, 0))}
          </Level>
        )}
      </div>
    </div>
  );
}
