export interface Snapshot {
  fields: string[];
  labels: string[][];
  rows: number[][];
}
export type Selection = { field: number; code: number };
export function decode(raw: string): Snapshot {
  const data: unknown = JSON.parse(raw);
  const strings = (v: unknown): v is string[] =>
    Array.isArray(v) && v.every((x) => typeof x === "string");
  if (
    !data ||
    typeof data !== "object" ||
    !("fields" in data) ||
    !("labels" in data) ||
    !("rows" in data)
  ) {
    throw Error("Missing financial data");
  }
  const { fields, labels, rows } = data;
  if (
    !strings(fields) ||
    !Array.isArray(labels) ||
    labels.length !== fields.length ||
    !labels.every(strings) ||
    !Array.isArray(rows) ||
    !rows.every(
      (row): row is number[] =>
        Array.isArray(row) &&
        row.length === fields.length + 2 &&
        row.every(Number.isSafeInteger) &&
        labels.every(
          (values, i) => typeof row[i] === "number" && values[Number(row[i])] !== undefined,
        ),
    )
  ) {
    throw Error("Invalid classification data");
  }
  return { fields, labels, rows };
}
export function project(data: Snapshot, path: Selection[], field: number) {
  const groups = new Map<number, { code: number; label: string; amount: number; count: number }>();
  let total = 0;
  const sources: number[] = [];
  for (const row of data.rows) {
    if (!path.every((p) => row[p.field] === p.code)) {
      continue;
    }
    const amount = row.at(-1) ?? 0;
    total += amount;
    sources.push(row.at(-2) ?? 0);
    const code = row[field];
    if (code === undefined) {
      continue;
    }
    const group = groups.get(code) ?? {
      code,
      label: data.labels[field]?.[code] ?? "Unknown",
      amount: 0,
      count: 0,
    };
    group.amount += amount;
    group.count++;
    groups.set(code, group);
  }
  return {
    total,
    sources,
    groups: [...groups.values()].sort(
      (a, b) => Math.abs(b.amount) - Math.abs(a.amount) || a.label.localeCompare(b.label),
    ),
  };
}
export function reconcile(base: number, adjustment: number, control: number) {
  return control - base - adjustment;
}

export function resolveFilters(
  data: Snapshot,
  selected: readonly { field: string; label: string }[],
): Selection[] {
  return selected.map(({ field, label }) => {
    const axis = data.fields.indexOf(field);
    const code = data.labels[axis]?.indexOf(label) ?? -1;
    if (code < 0) {
      throw Error("Missing source classification: " + label);
    }
    return { field: axis, code };
  });
}
