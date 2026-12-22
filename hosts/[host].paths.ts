import { fileURLToPath } from "node:url"
import { loadData } from "../src/data.ts"
import { type HostPage, hostPages } from "../src/pages.ts"

const root = fileURLToPath(new URL("..", import.meta.url))

export default {
  watch: ["../data/**/*.json", "./*/*.md"],
  // Record text reaches the page only through params, which the template escapes; never generate markdown from it.
  paths: (): { params: HostPage & { host: string } }[] => [...hostPages(root, loadData(root))].map(([host, page]) => ({ params: { host, ...page } })),
}
