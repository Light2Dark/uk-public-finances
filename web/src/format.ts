const sign = (value: number) => (value < 0 ? "−" : "");
const number = (value: number, options?: Intl.NumberFormatOptions) =>
  Math.abs(value).toLocaleString("en-GB", options);

export const money = (value: number) => {
  if (value === 0) {
    return "£0";
  }
  const billions = Math.abs(value) >= 1e9;
  const digits = number(value / (billions ? 1e9 : 1e6), {
    maximumFractionDigits: 3,
  });
  return `${sign(value)}£${digits}${billions ? "bn" : "m"}`;
};

export const exactPounds = (value: number) =>
  `${sign(value)}£${number(value, { maximumFractionDigits: 0 })}`;

export const poundsMillions = (value: number) =>
  `${sign(value)}£${number(value / 1e6, { maximumFractionDigits: 3 })}m`;

export const numberMillions = (value: number) =>
  (value / 1e6).toLocaleString("en-GB", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });

export const poundsBillions = (value: number) =>
  `${sign(value)}£${number(value / 1e9, {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  })}bn`;
