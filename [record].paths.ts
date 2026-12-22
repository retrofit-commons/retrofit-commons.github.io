import { fileURLToPath } from "node:url"
import { type Page, pages } from "./src/derive.ts"
import { loadModel } from "./src/model.ts"

interface Route {
  params: { record: string; title: string; page: Page }
  content: string
}

const root = fileURLToPath(new URL(".", import.meta.url))

export default {
  watch: ["./data/**/*"],
  paths(): Route[] {
    const model = loadModel(root)

    // A guide is a page of its own, so that it is searched and edited as the file it is.
    return [...pages(model)]
      .filter(([id]) => !model.documents.has(id))
      .map(([id, page]) => ({ params: { record: id, title: page.title, page }, content: `# {{ $params.title }}\n\n<RecordPage :page="$params.page" />` }))
  },
}
