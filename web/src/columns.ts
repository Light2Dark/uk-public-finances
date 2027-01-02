export function columnName(index: number): string {
  return (
    (index >= 26 ? columnName(Math.floor(index / 26) - 1) : "") +
    String.fromCharCode(65 + (index % 26))
  );
}

export function columnIndex(name: string): number {
  let index = 0;
  for (const letter of name) {
    const digit = letter.charCodeAt(0) - 64;
    if (digit < 1 || digit > 26) {
      return -1;
    }
    index = index * 26 + digit;
  }
  return index - 1;
}

export function parseCell(cell: string) {
  const match = /^([A-Z]+)([1-9]\d*)$/.exec(cell);
  const letters = match?.[1];
  const digits = match?.[2];
  if (!letters || !digits) {
    return undefined;
  }
  return { column: columnIndex(letters), row: Number(digits) - 1 };
}

export function gridColumns(data: readonly (readonly unknown[])[]) {
  const width = data.reduce((max, row) => Math.max(max, row.length), 0);
  return Array.from({ length: width }, (_, index) => columnName(index));
}
