import { fileURLToPath } from "node:url"
import { loadData } from "./src/data.ts"

export interface Row {
  id: string
  car: string
  part: string
  result: string
  evidence: string
  date: string
}

declare const data: Row[]
export { data }

export default {
  watch: ["./data/**/*.json"],
  load(): Row[] {
    const { parts, fitments } = loadData(fileURLToPath(new URL(".", import.meta.url)))
    return [...fitments].map(([id, fitment]) => {
      const part = parts.get(fitment.part)
      if (part === undefined) throw new Error(`${id}: unknown part ${fitment.part}`)
      const { make, chassis, modelYear } = fitment.vehicle
      return {
        id,
        car: `${make} ${chassis} (${modelYear})`,
        part: part.name,
        result: fitment.result,
        evidence: fitment.evidence,
        date: fitment.date,
      }
    })
  },
}
