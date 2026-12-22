/** A cell's values: a row may be filed under several for one column. */
export type Values = string | readonly string[]

export function facetValues<T>(rows: readonly T[], read: (row: T) => Values): string[] {
  return [...new Set(rows.flatMap((row) => [read(row)].flat()))].filter((value) => value !== "").sort((first, second) => first.localeCompare(second, "en-GB"))
}

export function hasValue(values: Values, chosen: string): boolean {
  return [values].flat().includes(chosen)
}
