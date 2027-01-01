export type SortState = { key: string; dir: "asc" | "desc" } | null;
export type SortValue = string | number | null | undefined;

/** Ascending, then descending, then back to the order the page started with. */
export const nextSort = (sort: SortState, key: string): SortState => {
  if (sort?.key !== key) return { key, dir: "asc" };
  return sort.dir === "asc" ? { key, dir: "desc" } : null;
};

/** Thai-aware and number-aware; blank values stay last in both directions. */
export const sortRows = <T>(
  rows: T[],
  sort: SortState,
  getters: Record<string, (row: T) => SortValue>,
): T[] => {
  const get = sort && getters[sort.key];
  if (!sort || !get) return rows;
  const blank = (v: SortValue) => v === null || v === undefined || v === "";
  return [...rows].sort((a, b) => {
    const x = get(a);
    const y = get(b);
    if (blank(x) || blank(y)) return Number(blank(x)) - Number(blank(y));
    const order =
      typeof x === "number" && typeof y === "number"
        ? x - y
        : String(x).localeCompare(String(y), "th", { numeric: true });
    return sort.dir === "asc" ? order : -order;
  });
};

/** The avatar letter: the first consonant of a name, without its Thai title or leading vowel. */
export const initial = (name: string): string =>
  name
    .trim()
    .replace(/^(นางสาว|นาง|นาย|น\.ส\.)\s*/, "")
    .replace(/^[เแโใไ]/, "")
    .charAt(0)
    .toUpperCase();
