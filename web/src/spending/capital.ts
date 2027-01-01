import bridge from "./bridge.json";
import capital from "./capital.json";

const row = bridge.find((item) => item.series.includes("MS5Z"));
if (!row) {
  throw Error("Missing ONS capital formation control");
}

const formation = row;
export type Exclusions = { welsh: boolean; scottish: boolean };
export function comparisonBase(item: (typeof bridge)[number], excluded: Exclusions) {
  return (
    item.base -
    (excluded.welsh ? item.welshSubmitted : 0) -
    (excluded.scottish ? item.scottishProvision : 0)
  );
}
export function capitalScenario(excluded: Exclusions) {
  const capitalSteps = [
    { name: "Mapped OSCAR capital budgets", amount: formation.base },
    ...(excluded.welsh
      ? [{ name: "Exclude Welsh submitted final outturn", amount: -formation.welshSubmitted }]
      : []),
    ...(excluded.scottish
      ? [{ name: "Exclude Scottish capital provision", amount: -formation.scottishProvision }]
      : []),
    ...capital.supplements,
    { name: "Remove budget inventories and valuables · 8(c) F10", amount: capital.removal },
    { name: "Fixed capital adjustment · 8(c) F33", amount: formation.adjustment },
    {
      name: "ONS inventories and valuables · ANMY",
      amount: capital.replacement,
      url: "https://www.ons.gov.uk/economy/governmentpublicsectorandtaxes/publicsectorfinance/datasets/publicsectorfinances",
    },
  ];
  const estimate = capitalSteps.reduce((sum, step) => sum + step.amount, 0);
  return { capitalSteps, estimate };
}
export const capitalControl = row.control;
