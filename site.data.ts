import { fileURLToPath } from "node:url"
import { type Entry, listing, type Page, pageModel } from "./src/derive.ts"
import { loadModel } from "./src/model.ts"
import { pagesIn, writtenSections } from "./src/written.ts"

export interface Site {
  items: Entry[]
  claims: Entry[]
  issues: Entry[]
  resources: Entry[]
  organisations: Entry[]
  /** What is recorded about each guide, by its address, to show around its text. */
  guides: Record<string, Page>
  sections: Record<string, { text: string; link: string }[]>
}

declare const data: Site
export { data }

const root = fileURLToPath(new URL(".", import.meta.url))

export default {
  watch: ["./data/**/*", "./{systems,hardware,software}/**/*.md"],
  load(): Site {
    const model = loadModel(root)

    return {
      items: listing(model, "item"),
      claims: listing(model, "claim"),
      issues: listing(model, "issue"),
      resources: listing(model, "resource"),
      organisations: listing(model, "organisation"),
      guides: Object.fromEntries([...model.documents.keys()].map((id) => [`/${id}`, pageModel(model, id)])),
      sections: Object.fromEntries(writtenSections.map((section) => [section, pagesIn(root, section)])),
    }
  },
}
