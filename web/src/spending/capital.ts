import { sheetLink } from "../library";
import bridge from "./bridge.json";
import capital from "./capital.json";

const entry = bridge.find((item) => item.series.includes("MS5Z"));
if (!entry) {
  throw Error("Missing ONS capital formation control");
}
const formation = entry;

type Exclusions = { welsh: boolean; scottish: boolean };
export function comparisonBase(item: (typeof bridge)[number], excluded: Exclusions) {
  return (
    item.base -
    (excluded.welsh ? item.welshSubmitted : 0) -
    (excluded.scottish ? item.scottishProvision : 0)
  );
}
export function capitalScenario(excluded: Exclusions) {
  const capitalSteps = [
    {
      name: "Mapped OSCAR capital budgets",
      amount: formation.base,
      url: sheetLink("oscar") + "?group=MS5Z",
    },
    ...(excluded.welsh
      ? [{ name: "Exclude Welsh submitted final outturn", amount: -formation.welshSubmitted }]
      : []),
    ...(excluded.scottish
      ? [{ name: "Exclude Scottish capital provision", amount: -formation.scottishProvision }]
      : []),
    ...capital.supplements.map((step) => ({
      ...step,
      url: step.name === "Defence" ? sheetLink("mod") : sheetLink("november", "Table_4!F13"),
    })),
    {
      name: "Remove mapped budget inventories and valuables",
      amount: excluded.welsh ? capital.removalExcludingWelshSubmitted : capital.removal,
    },
    {
      name: "Fixed capital adjustment · 8(c) F33",
      amount: formation.adjustment,
      url: sheetLink("november", "Table_8_(c)!F33"),
    },
    {
      name: "ONS inventories and valuables · ANMY",
      amount: capital.replacement,
      url: sheetLink("capital"),
    },
  ];
  const estimate = capitalSteps.reduce((sum, step) => sum + step.amount, 0);
  return { capitalSteps, estimate };
}
export const capitalControl = formation.control;
