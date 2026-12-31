// "YYYY-MM-DD" <-> Date in local time. toISOString() and new Date("YYYY-MM-DD")
// both go through UTC, which is a day off in Thailand before 07:00.
export const toIsoDate = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const fromIsoDate = (value: string): Date | undefined => {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return year && month && day ? new Date(year, month - 1, day) : undefined;
};
