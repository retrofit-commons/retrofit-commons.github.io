import { fileURLToPath } from "node:url"
import { loadData } from "./src/data.ts"
import { type FitmentRow, fitmentRows } from "./src/pages.ts"

declare const data: FitmentRow[]
export { data }

export default {
  watch: ["./data/**/*.json"],
  load: (): FitmentRow[] => fitmentRows(loadData(fileURLToPath(new URL(".", import.meta.url)))),
}
