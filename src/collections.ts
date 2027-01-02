export const sources = {
  mnn1: { title: "Minna no Nihongo I", short: "MNN I", kind: "Kotoba", unit: "Chapter" },
  mnn2: { title: "Minna no Nihongo II", short: "MNN II", kind: "Kotoba", unit: "Chapter" },
  jft: { title: "JFT-Basic A2", short: "Kotoba", kind: "Kotoba", unit: "Set" },
  kanji: { title: "JFT-Basic A2", short: "Kanji", kind: "Kanji", unit: "Set" },
} as const;

export type Source = keyof typeof sources;
export const families = {
  MNN: ["mnn1", "mnn2"],
  JFT: ["jft", "kanji"],
} as const satisfies Record<string, readonly Source[]>;
export type Family = keyof typeof families;
export const sourceIds = Object.values(families).flat();
export const familyOf = (s: Source): Family => families.MNN.some((id) => id === s) ? "MNN" : "JFT";
