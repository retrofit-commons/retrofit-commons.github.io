import { fileURLToPath } from "node:url"
import { loadData } from "./src/data.ts"
import { hostName } from "./src/pages.ts"

export interface Row {
  id: string
  title: string
  publisher: string
  hosts: string
  source: string
}

declare const data: Row[]
export { data }

export default {
  watch: ["./data/{documents,hosts}/*.json"],
  load(): Row[] {
    const { documents, hosts: records } = loadData(fileURLToPath(new URL(".", import.meta.url)))

    return [...documents].map(([id, { title, publisher, hosts, source }]) => ({
      id,
      title,
      publisher,
      hosts: hosts
        .map((slug) => {
          const host = records.get(slug)
          if (host === undefined) throw new Error(`${id}: unknown host ${slug}`)

          return hostName(host)
        })
        .join(", "),
      source,
    }))
  },
}
