/** The model names of the United Kingdom recall file, and the recorded cars of each family with the years they were built, from the table beside this file. */
import { readFileSync } from "node:fs"
import { rowsOf } from "./csv.ts"

interface Car { car: string, from: number, to: number }
export interface Family { model: RegExp, cars: Car[] }

const [, ...rows] = rowsOf(readFileSync(new URL("families.csv", import.meta.url), "utf8"))

export const families: Family[] = [...Map.groupBy(rows, ([model = ""]) => model)].map(([model, listed]) => ({
  model: new RegExp(model, "u"),
  cars: listed.map(([, car = "", from, to]) => ({ car, from: Number(from), to: Number(to) })),
}))
