import { fileURLToPath } from "node:url"
import { loadData } from "./src/data.ts"

export interface Row {
  id: string
  host: string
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
      const { kind, make, model, variant, year } = fitment.host
      const name = variant === undefined ? `${make} ${model}` : `${make} ${model} ${variant}`
      return {
        id,
        host: `${name} (${year}, ${kind})`,
        part: part.name,
        result: fitment.result,
        evidence: fitment.evidence,
        date: fitment.date,
      }
    })
  },
}
