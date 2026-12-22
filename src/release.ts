export interface Release {
  tag: string
  /** ISO 8601 date and time of the tagged commit. */
  date: string
}

const units: readonly { unit: Intl.RelativeTimeFormatUnit; seconds: number }[] = [
  { unit: "year", seconds: 31_557_600 },
  { unit: "month", seconds: 2_629_800 },
  { unit: "day", seconds: 86_400 },
  { unit: "hour", seconds: 3_600 },
  { unit: "minute", seconds: 60 },
]

const millisecondsPerSecond = 1_000

/** How long before `now` the date was, in the largest whole unit, such as "3 days ago". */
export function age(date: Date, now: Date): string {
  const elapsed = (now.getTime() - date.getTime()) / millisecondsPerSecond
  const format = new Intl.RelativeTimeFormat("en-GB", { numeric: "always" })
  for (const { unit, seconds } of units) {
    if (elapsed >= seconds) return format.format(-Math.floor(elapsed / seconds), unit)
  }

  return "just now"
}
