import { defineComponent, h, type VNode } from "vue"
import type { Phrase } from "../../src/derive.ts"

/** Words and links in reading order, such as the limits on a claim. */
export default defineComponent<{ parts: Phrase }>(
  (props) => (): (VNode | string)[] => props.parts.map((part) => (typeof part === "string" ? part : h("a", { key: part.link, href: part.link }, part.text))),
  { props: ["parts"] },
)
