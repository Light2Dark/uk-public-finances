import schema from "./spending/schema.json";

export const craDimensions = new Map<string, number>(Object.entries(schema.cra.dimensions));
export const craSegmentColumn = schema.cra.segment;
export const craSpendingTypeColumn = schema.cra.spendingType;
export const craAmountColumn = schema.cra.amount;
export const oscarAmountColumn = schema.oscar.amount;
