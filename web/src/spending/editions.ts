import snapshot from "./editions.json";
export const { editions, sectors: historicalSectors } = snapshot;
export function publishedOn(source: { date: string }) {
  return new Date(source.date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
export const comparisonDates =
  publishedOn(editions.ons_september) + " → " + publishedOn(editions.ons);
