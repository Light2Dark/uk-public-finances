const context =
  typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
if (context) {
  context.font = "700 14px system-ui, sans-serif";
}
function width(text: string) {
  return Math.ceil(context?.measureText(text).width ?? text.length * 9);
}
const cache = new Map<string, { lines: string[]; widest: number }>();
export function labelLayout(text: string) {
  const cached = cache.get(text);
  if (cached) {
    return cached;
  }
  let lines = [text];
  let widest = width(text);
  if (widest > 190) {
    for (const match of text.matchAll(/\s+/g)) {
      const first = text.slice(0, match.index);
      const second = text.slice(match.index + match[0].length);
      const size = Math.max(width(first), width(second));
      if (size < widest) {
        lines = [first, second];
        widest = size;
      }
    }
  }
  const result = { lines, widest };
  cache.set(text, result);
  return result;
}
