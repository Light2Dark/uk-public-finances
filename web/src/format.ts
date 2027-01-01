export const money = (n: number) =>
  n === 0
    ? "£0"
    : (n < 0 ? "−" : "") +
      "£" +
      (Math.abs(n) / (Math.abs(n) < 1e9 ? 1e6 : 1e9)).toLocaleString("en-GB", {
        maximumFractionDigits: 3,
      }) +
      (Math.abs(n) < 1e9 ? "m" : "bn");

export const exactPounds = (value: number) =>
  value.toLocaleString("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  });

export const poundsMillions = (amount: number) =>
  "£" + (amount / 1e6).toLocaleString("en-GB", { maximumFractionDigits: 3 }) + "m";

export const numberMillions = (amount: number) =>
  (amount / 1e6).toLocaleString("en-GB", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });

export const poundsBillions = (amountInMillions: number) =>
  "£" + (amountInMillions / 1000).toFixed(3) + "bn";
