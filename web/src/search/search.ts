import { routes } from "../accounts";

export const aliases: Record<string, string[]> = {
  CUDG: ["petrol", "diesel", "gasoline", "fuel tax"],
  NZGF: ["value added tax"],
  MS6W: ["pay as you earn"],
  MS62: ["cgt"],
  CPRN: ["corporate tax"],
  MM9F: ["stamp duty land tax", "sdlt"],
};

export function normalize(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function makeScore(entries: typeof routes) {
  const index = new Map(
    entries.map(({ item }) => {
      return [
        item.id,
        {
          name: normalize(item.name),
          series: item.cell ? normalize(item.id) : undefined,
          description: normalize(item.description),
          sourceLabel: normalize(item.sourceLabel ?? ""),
          aliases: aliases[item.id] ?? [],
        },
      ];
    }),
  );

  // cmdk sorts positive scores in descending order and hides zero scores.

  return function score(id: string, search: string): number {
    const item = index.get(id);
    if (!item) {
      return 0;
    }
    if (!search.trim()) {
      return 1;
    }
    const query = normalize(search);
    if (!query) {
      return 0;
    }
    if (item.name === query || item.series === query) {
      return 1;
    }
    if (item.name.startsWith(query)) {
      return 0.9;
    }
    if (item.series?.startsWith(query)) {
      return 0.85;
    }
    if (item.name.includes(" " + query)) {
      return 0.8;
    }
    if (item.name.includes(query)) {
      return 0.7;
    }
    if (item.aliases.some((alias) => alias.includes(query))) {
      return 0.6;
    }
    if (item.description.includes(query) || item.sourceLabel.includes(query)) {
      return 0.5;
    }
    return 0;
  };
}
export const accountScore = makeScore(routes);
