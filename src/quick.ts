import type { LibraryState, Word } from "./App";
import { readLocal, shuffled } from "./bank";
import { familyOf, sources, type Source } from "./collections";
import { currentIds } from "./progress";

export const subjects = {
  hiragana: ["Hiragana", "ひらがな", "Kana and romaji"],
  katakana: ["Katakana", "カタカナ", "Kana and romaji"],
  kanji: ["Kanji", "漢字", "Readings and meanings"],
  kotoba: ["Kotoba", "言葉", "Vocabulary"],
} as const;
export type Subject = keyof typeof subjects;
export const subjectKeys = Object.keys(subjects) as Subject[];
export function isSubject(key: string): key is Subject {
  return Object.hasOwn(subjects, key);
}
export function quickSource(subject: string, source: Source): Source {
  if (familyOf(source) === "JFT") {
    if (subject === "kanji") return "kanji";
    if (subject === "kotoba") return "jft";
  }
  return source;
}
export const sourceLabel = (source: Source) => familyOf(source) === "JFT" ? "JFT" : sources[source].short;
export const isKana = (subject: Subject) => subject === "hiragana" || subject === "katakana";
export type Game = "Quiz" | "Blitz" | "Match" | "Mistakes";
export const directions = {
  romaji: ["Kana", "Romaji"],
  kana: ["Romaji", "Kana"],
  reading: ["Kanji", "Reading"],
  writing: ["Reading", "Kanji"],
  meaning: ["Kanji", "Meaning"],
  character: ["Meaning", "Kanji"],
  translate: ["Japanese", "Indonesian"],
  japanese: ["Indonesian", "Japanese"],
  listen: ["Audio", "Meaning"],
  dictate: ["Audio", "Japanese"],
} as const;
export type Direction = keyof typeof directions;
export const listening = (d: Direction) => d === "listen" || d === "dictate";
export function formats(subject: Subject): Direction[] {
  if (isKana(subject)) return ["romaji", "kana"];
  return subject === "kanji"
    ? ["reading", "meaning", "character", "writing"]
    : ["translate", "japanese", "listen", "dictate"];
}

export type Entry = {
  id: string;
  group: string;
  word: Word;
  aliases: Set<string>;
  topic: number;
};
export type Prompt = { entry: Entry; direction: Direction };
export type Voices = {
  play: (button: HTMLElement, word: Word) => Promise<boolean>;
  stop: () => void;
  muted: () => boolean;
  path: (word: Word) => string;
  example: (word: Word) => [string, string, string, string];
};

export const kanaGroups = [
  ["Basic", "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん",
    "a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa wo n"],
  ["Dakuten & handakuten", "がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ",
    "ga gi gu ge go za ji zu ze zo da ji zu de do ba bi bu be bo pa pi pu pe po"],
  ["Youon", "きゃきゅきょしゃしゅしょちゃちゅちょにゃにゅにょひゃひゅひょみゃみゅみょりゃりゅりょぎゃぎゅぎょじゃじゅじょびゃびゅびょぴゃぴゅぴょ",
    "kya kyu kyo sha shu sho cha chu cho nya nyu nyo hya hyu hyo mya myu myo rya ryu ryo gya gyu gyo ja ju jo bya byu byo pya pyu pyo"],
];
const similar = [
  "めぬねれわ", "るろらち", "はほまも", "さきち", "いりこに", "あおむす", "たなけは", "つしうら", "そさてを",
  "シツソンノ", "クケタワヲ", "フラワウ", "アマヤ", "メヌス", "チテキ", "ナメオホ", "イレルト", "コユロヨ", "モヒミニ",
];
function syllables(subject: Subject) {
  return kanaGroups.flatMap(([, kana, latin], i) =>
    latin.split(" ").map((romaji, n): Entry => {
      const size = i === 2 ? 2 : 1;
      const hiragana = kana.slice(n * size, (n + 1) * size);
      const text = subject === "hiragana" ? hiragana :
        [...hiragana].map((ch) => String.fromCharCode(ch.charCodeAt(0) + 96)).join("");
      return {
        id: text, group: String(i + 1), word: [text, "", romaji, ""],
        aliases: new Set([text, romaji]), topic: -1,
      };
    }),
  );
}

const topics = [
  /makan|minum|masak|sayur|buah|daging|ikan|telur|nasi|susu|roti|kopi|teh\b|air\b|sup\b|mie\b|gula|garam/,
  /kereta|bus\b|mobil|sepeda|pesawat|jalan|stasiun|taksi|kendaraan|kapal|bandara/,
  /hari|waktu|bulan|tahun|minggu|jam|menit|pagi|siang|malam|sore|besok|kemarin/,
  /kakak|adik|ibu|ayah|putri|anak|nenek|kakek|orang|keluarga|saudara|suami|istri/,
  /sekolah|buku|belajar|guru|murid|kelas|siswa|mahasiswa|ujian|kuliah|pelajaran/,
  /hujan|panas|dingin|cuaca|angin|salju|awan|cerah/,
  /putih|hitam|merah|kuning|biru|hijau|warna|abu-abu/,
  /kantor|kerja|karyawan|perusahaan|rapat|pegawai|direktur/,
  /tangan|kaki|kepala|perut|mata|hidung|mulut|telinga|gigi|badan|wajah/,
  /satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|puluh|ratus|ribu/,
];
const clean = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\([^)]*\)|[^\p{L}\p{N}]/gu, "");
const sound = (kana: string) => clean(kana)
  .replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 96))
  .replaceAll("づ", "ず").replaceAll("ぢ", "じ").replaceAll("おう", "おお");

export function entries(subject: Subject, state: LibraryState): Entry[] {
  if (isKana(subject)) return syllables(subject);
  const ids = currentIds(state.source);
  let index = 0;
  const all = state.chapters.flatMap((ch) => state.deck[ch].words.map((word): Entry => {
    const [kana, kanji, , meaning] = word;
    const terms = meaning.replace(/\([^)]*\)/g, "").split(/[,;/]|\s+atau\s+/i);
    const aliases = new Set([
      ...kana.split("／").map(sound), ...kanji.split("／").map(clean), ...terms.map(clean), clean(meaning),
    ].filter(Boolean));
    return {
      id: ids[index++], group: String(ch), word, aliases,
      topic: topics.findIndex((pattern) => pattern.test(meaning.toLowerCase())),
    };
  }));
  const words = subject === "kanji" ? all.filter((e) => /\p{Script=Han}/u.test(e.word[1])) : all;
  const alternatives = new Map<string, Set<string>>();
  for (const { aliases } of words) {
    for (const term of aliases) {
      const meanings = alternatives.get(term) ?? new Set();
      for (const alias of aliases) meanings.add(alias);
      alternatives.set(term, meanings);
    }
  }
  // Exclude answers that match another reading or translation of the same prompt.
  for (const entry of words) {
    entry.aliases = new Set([...entry.aliases].flatMap((term) => [...alternatives.get(term)!]));
  }
  return words;
}

export function sides({ entry: { word: [kana, kanji, romaji, meaning] }, direction }: Prompt): [string, string] {
  switch (direction) {
    case "romaji": return [kana, romaji];
    case "kana": return [romaji, kana];
    case "reading": return [kanji, kana];
    case "writing": return [kana, kanji];
    case "character":
    case "japanese": return [meaning, kanji || kana];
    case "dictate": return [kana, kanji || kana];
    case "listen": return [kana, meaning];
    default: return [kanji || kana, meaning];
  }
}

function distinct(a: Entry, b: Entry) {
  for (const term of a.aliases) if (b.aliases.has(term)) return false;
  return a !== b;
}

function similarity(a: Entry, b: Entry) {
  const [kana, kanji, latin] = a.word, [other, spelling, roman] = b.word;
  let score = Math.random() * 6;
  if (a.group === b.group) score += 3;
  if (a.topic >= 0 && a.topic === b.topic) score += 7;
  if (kana.length === other.length) score += 2;
  if (kanji.length === spelling.length) score += 2;
  if (latin[0] === roman[0] || latin.at(-1) === roman.at(-1)) score += 2;
  if (kana.endsWith("ます") !== other.endsWith("ます")) score -= 8;
  if (a.word[3]) {
    if (kanji && [...kanji].some((c) => /\p{Script=Han}/u.test(c) && spelling.includes(c))) score += 5;
  } else if (similar.some((set) => set.includes(kana[0]) && set.includes(other[0]))) score += 6;
  return score;
}

export function options(prompt: Prompt, pool: Entry[], all: Entry[]) {
  const chosen = [prompt.entry];
  for (const group of pool === all ? [pool] : [pool, all]) {
    const ranked = group.map((entry) => ({ entry, value: similarity(prompt.entry, entry) }));
    ranked.sort((a, b) => b.value - a.value);
    for (const { entry } of ranked) {
      if (chosen.every((e) => distinct(e, entry))) chosen.push(entry);
      if (chosen.length === 4) break;
    }
    if (chosen.length === 4) break;
  }
  return shuffled(chosen.map((entry) => sides({ ...prompt, entry })[1]));
}

export function pairs(pool: Entry[]) {
  const chosen: Entry[] = [];
  for (const entry of shuffled(pool)) {
    if (chosen.every((e) => distinct(e, entry))) chosen.push(entry);
    if (chosen.length === 6) break;
  }
  return chosen;
}

export function quizItems(available: Prompt[], limit: number) {
  const seen = new Set<string>();
  const selected: Prompt[] = [];
  const repeat: Prompt[] = [];
  for (const prompt of shuffled(available)) {
    const [question] = sides(prompt);
    const key = `${prompt.direction}:${listening(prompt.direction) ? sound(question) : clean(question)}`;
    if (seen.has(key)) repeat.push(prompt);
    else selected.push(prompt);
    if (selected.length === limit) break;
    seen.add(key);
  }
  return selected.concat(repeat).slice(0, limit);
}

export type Stats = { answered: number; correct: number; best: number; combo: number; missed: Record<string, Direction> };
export const quickKey = (subject: Subject, source: Source) =>
  isKana(subject) ? `quick.${subject}` : `quick.${subject}.${source}`;
export const emptyStats = (): Stats => ({ answered: 0, correct: 0, best: 0, combo: 0, missed: {} });
export function validStats(key: string, data: Stats) {
  const [, subject, source] = key.split(".");
  if (!isSubject(subject) || !data || !data.missed || typeof data.missed !== "object" || Array.isArray(data.missed))
    return false;
  if (![data.answered, data.correct, data.best, data.combo].every((v) => Number.isSafeInteger(v) && v >= 0)
    || data.correct > data.answered || data.combo > data.correct) return false;
  if (isKana(subject)) {
    if (key !== `quick.${subject}`) return false;
  } else {
    if (!["mnn1", "mnn2", subject === "kanji" ? "kanji" : "jft"].includes(source)) return false;
    if (key !== `quick.${subject}.${source}`) return false;
  }
  const ids = new Set(isKana(subject) ? syllables(subject).map((e) => e.id) : currentIds(source));
  return Object.entries(data.missed).every(([id, d]) => ids.has(id) && formats(subject).includes(d));
}
export function quickStats(subject: Subject, source: Source) {
  const key = quickKey(subject, source);
  const data = readLocal<Stats | null>(key, null);
  return data && validStats(key, data) ? data : emptyStats();
}
