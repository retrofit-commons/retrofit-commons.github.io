import { fileURLToPath } from "node:url"
import { loadData } from "./src/data.ts"

export interface Row {
  id: string
  title: string
  publisher: string
  cars: string
  source: string
}

declare const data: Row[]
export { data }

export default {
  watch: ["./data/documents/*.json"],
  load(): Row[] {
    const { documents } = loadData(fileURLToPath(new URL(".", import.meta.url)))
    return [...documents].map(([id, { title, publisher, vehicles, source }]) => ({
      id,
      title,
      publisher,
      cars: vehicles.map(({ make, chassis }) => `${make} ${chassis}`).join(", "),
      source,
    }))
  },
}
