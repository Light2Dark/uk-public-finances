import type { Item } from "./accounts";

const acronyms = new Set(
  "UK NHS HM HMRC DWP EU NI VAT IT ALB BBC MOD RAF AFPS RPA ONS DLA PIP UC ESA DFE HS HMP GP GPS R&D SIA HMCTS HMPS NCA DVLA DFT DEFRA MOD FCDO DESNZ DIT DLUHC DHSC DWP BEIS UKRI UKSA HMPO BBC ICO IT GCSE STEM NATO UN NDPB PAYE NIC NICS NHSBT APHA BIS CEO HCA MPP NSIP OFLOG ELIMS ERM CEFAS JNCC UKEF MHCLG RDEL CDEL DEL AME LISA DG LA FC ACAS AHDB MMO GCS UKAEA".split(
    " ",
  ),
);
const programmePattern = /^([SX][A-Z0-9]{7})(?:\s*[-–]\s*|\s+)(.+)$/u;

export function programmeTitle(label: string): string {
  const match = programmePattern.exec(label.trim());
  if (!match?.[2]) {
    return label;
  }
  const title = match[2].trim();
  const name =
    title === title.toUpperCase()
      ? title.replace(/[A-Z]+(?:&[A-Z]+)?/g, (word: string, index: number) => {
          if (word === "S" && /['’]/.test(title.charAt(index - 1))) {
            return "s";
          }
          if (word === "DFE") {
            return "DfE";
          }
          if (acronyms.has(word)) {
            return word;
          }
          if (index > 0 && ["AND", "OF", "THE", "TO", "FOR", "IN"].includes(word)) {
            return word.toLowerCase();
          }
          return word.charAt(0) + word.slice(1).toLowerCase();
        })
      : title;
  return name;
}

export function programmeItem(item: Item, label: string): Item {
  const code = programmePattern.exec(label.trim())?.[1];
  return code
    ? { ...item, name: programmeTitle(label), programmeCode: code, sourceLabel: label }
    : item;
}
