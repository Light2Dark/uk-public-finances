import { left, right, total, type Item } from "../accounts";
import { labelLayout } from "./labels";
export const column = 260;
const hub = 140;
const first = 204;
const margin = 180;

type Position = {
  item: Item;
  lines: string[];
  x: number;
  y: number;
  direction: -1 | 1;
  width: number;
  ribbon: string;
  visibility: number;
  expanded: number;
  start: number;
};

type Branch = {
  item: Item;
  lines: string[];
  width: number;
  height: number;
  extent: number;
  children: Branch[];
  expanded: number;
};

function sumHeight(branches: Branch[]) {
  return branches.reduce((s, b) => s + b.height, 0);
}

function extent(branches: Branch[]) {
  return Math.max(0, ...branches.map((b) => b.extent));
}

export function layout(
  open: ReadonlySet<string>,
  progress?: ReadonlyMap<string, number>,
  model: { left: readonly Item[]; right: readonly Item[]; total: number } = { left, right, total },
) {
  const positions: Position[] = [];
  const scale = Math.max(
    model.total,
    model.left.reduce((sum, item) => sum + Math.abs(item.value), 0),
    model.right.reduce((sum, item) => sum + Math.abs(item.value), 0),
    1,
  );
  function measure(items: readonly Item[]): Branch[] {
    return items.map((item) => {
      const width = item.value === 0 ? 0 : Math.max(2, (Math.abs(item.value) / scale) * 280);
      const expanded = progress?.get(item.id) ?? Number(open.has(item.id));
      const children = expanded ? measure(item.children) : [];
      const { lines, widest } = labelLayout(item.name);
      const base = Math.max(lines.length > 1 ? 82 : 69, width + 25);
      return {
        item,
        lines,
        width,
        expanded,
        children,
        height:
          base +
          expanded *
            Math.max(
              0,
              Math.max(sumHeight(children), width + 106 + (lines.length - 1) * 36) - base,
            ),
        extent: Math.max(widest + 13 + 24 - margin, expanded * (column + extent(children))),
      };
    });
  }
  const incoming = measure(model.left);
  const outgoing = measure(model.right);
  const center = (incoming.length ? margin + first + extent(incoming) : 16) + hub / 2;
  const height = Math.max(480, sumHeight(incoming), sumHeight(outgoing)) + 24;
  function place(
    branches: Branch[],
    start: number,
    parentY: number,
    direction: -1 | 1,
    parentWidth: number,
    distance: number,
    visibility: number,
  ) {
    if (!branches.length) {
      return;
    }
    let top = parentY - (sumHeight(branches) * visibility) / 2;
    let source = parentY - parentWidth / 2;
    const gross = branches.reduce((s, b) => s + b.width, 0);
    const x = start + direction * distance * visibility;
    const mid = (start + x) / 2;
    for (const { item, lines, width, height, children, expanded } of branches) {
      // Deductions and minimum widths can make gross children wider than their net parent.
      const slice = gross ? (width / gross) * parentWidth : 0;
      const y = top + (height * visibility) / 2;
      const end = y - width / 2;
      const ribbon = `M${start} ${source} C${mid} ${source} ${mid} ${end} ${x} ${end} v${width} C${mid} ${end + width} ${mid} ${source + slice} ${start} ${source + slice}Z`;
      positions.push({ item, lines, x, y, direction, width, ribbon, visibility, expanded, start });
      place(children, x, y, direction, width, column, visibility * expanded);
      top += height * visibility;
      source += slice;
    }
  }
  place(incoming, center - hub / 2, height / 2, -1, 280, first, 1);
  place(outgoing, center + hub / 2, height / 2, 1, 280, first, 1);
  return {
    positions,
    center,
    height,
    width: center + hub / 2 + (outgoing.length ? first + margin + extent(outgoing) : 16),
  };
}
