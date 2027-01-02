import { expect, test } from "vite-plus/test";

import { exactPounds, money, numberMillions, poundsBillions, poundsMillions } from "./format";

test("compact pounds keep their sign outside the currency marker", () => {
  expect(money(0)).toBe("£0");
  expect(money(999_000_000)).toBe("£999m");
  expect(money(1_362_997_000_000)).toBe("£1,362.997bn");
  expect(money(-2_601_000_000)).toBe("−£2.601bn");
  expect(exactPounds(-16_427_000_000)).toBe("−£16,427,000,000");
  expect(poundsMillions(245_000_000)).toBe("£245m");
  expect(poundsMillions(-245_000_000)).toBe("−£245m");
});

test("billions and table millions use pounds as their input unit", () => {
  expect(poundsBillions(1_120_849_000_000)).toBe("£1,120.849bn");
  expect(poundsBillions(-1_234_000_000)).toBe("−£1.234bn");
  expect(numberMillions(-2_601_000_000)).toBe("-2,601.000");
});
