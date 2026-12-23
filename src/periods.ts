import type { Node } from "./model.ts"

/* When the values of a host's dimensions were made, from their "from" and "to": a year, a month or a day. */

/** A period stretched over the whole of what it names, as its first or its last day. */
const edge = (value: unknown, fill: "00" | "99"): string | undefined => {
  if (typeof value !== "string" && typeof value !== "number") return undefined
  const [year, month = fill, day = fill] = String(value).split("-")

  return `${String(year)}-${month}-${day}`
}

interface Window {
  from: string
  to: string
}

function windowOf({ data }: Readonly<Node>): Window | undefined {
  const [from, to] = [edge(data.from, "00"), edge(data.to, "99")]

  return from === undefined && to === undefined ? undefined : { from: from ?? "0", to: to ?? "9999" }
}

/** Whether two windows share more than the month or year one hands over to the other in. */
function overlap(first: Readonly<Window>, second: Readonly<Window>): boolean {
  const handover = (ends: string, starts: string): boolean => ends.replaceAll("-99", "-00") <= starts

  return !handover(first.to, second.from) && !handover(second.to, first.from)
}

/**
 * The value of a dimension that succeeds itself in time, such as a phase, that was made when all of `made` were, where only one was.
 * A dimension whose values were made side by side, such as variants, gives nothing, nor does one with a value of no known time.
 */
export function onlyOfItsTime(values: readonly Node[], made: readonly Node[]): Node | undefined {
  const windows = values.map((value) => windowOf(value))
  if (values.length < 2 || !windows.every((each) => each !== undefined)) return undefined
  if (windows.some((first, at) => windows.slice(at + 1).some((second) => overlap(first, second)))) return undefined
  const times = made.flatMap((each) => windowOf(each) ?? [])
  if (times.length === 0) return undefined
  const [found, ...others] = values.filter((_, at) => times.every((time) => overlap(time, windows[at] ?? time)))

  return others.length === 0 ? found : undefined
}
