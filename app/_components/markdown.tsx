import { Alert, Anchor, Table, TableScrollContainer, TableTbody, TableTd, TableTh, TableThead, TableTr, Typography } from "@mantine/core"
import { Info, TriangleAlert } from "lucide-react"
import type { ReactNode } from "react"
import ReactMarkdown from "react-markdown"
import rehypeSlug from "rehype-slug"
import remarkGfm from "remark-gfm"
import { alertProperty, remarkAlerts } from "../../src/markdown.ts"
import { checkedLink } from "../../src/site.ts"
import { wrapped } from "../_theme/elements.css.ts"
import type { OutlineHeading } from "./heading.tsx"

const warnings: ReadonlySet<string> = new Set(["warning", "caution"])

/** As much of an HTML syntax tree as listing its headings needs. */
interface Element {
  type: string
  tagName?: string
  value?: string
  properties?: { id?: unknown }
  children?: Element[]
}

const textOf = (node: Element): string => node.value ?? (node.children ?? []).map((child) => textOf(child)).join("")

const sectionsOf = (node: Element): OutlineHeading[] =>
  node.tagName === "h2" && typeof node.properties?.id === "string" ? [{ id: node.properties.id, value: textOf(node) }] : (node.children ?? []).flatMap((child) => sectionsOf(child))

/**
 * Contributors' Markdown, and the section headings in it. Any HTML in it is shown as the text it is, and an address that could run code is dropped.
 */
export function markdown({ source, path }: Readonly<{ source: string; path: string }>): { body: ReactNode; headings: readonly OutlineHeading[] } {
  const headings: OutlineHeading[] = []
  const listHeadings = () => (tree: Element): void => { headings.push(...sectionsOf(tree)) }
  // Called rather than drawn: it is synchronous and keeps no state, and the headings are needed beside it.
  const body = (
    <Typography>
      {ReactMarkdown({
        children: source,
        remarkPlugins: [remarkGfm, remarkAlerts],
        rehypePlugins: [rehypeSlug, listHeadings],
        components: {
          a: ({ href, children, id, title }) => (
            <Anchor id={id} title={title} inherit href={href === undefined || href === "" ? undefined : checkedLink(href, path)}>
              {children}
            </Anchor>
          ),
          blockquote: ({ node, children }) => {
            const alert = node?.properties[alertProperty]
            if (typeof alert !== "string") return <blockquote>{children}</blockquote>
            const warning = warnings.has(alert)
            const Icon = warning ? TriangleAlert : Info

            return (
              <Alert color={warning ? "yellow" : "blue"} title={alert.charAt(0).toUpperCase() + alert.slice(1)} icon={<Icon size={18} aria-hidden="true" />} my="md">
                {children}
              </Alert>
            )
          },
          pre: ({ children }) => <pre className={wrapped}>{children}</pre>,
          // Wide enough that a column of prose keeps more than a few words to a line, and focusable so that the keyboard can scroll it.
          table: ({ children }) => (
            <TableScrollContainer minWidth={400} type="native" tabIndex={0}>
              <Table>{children}</Table>
            </TableScrollContainer>
          ),
          thead: ({ children }) => <TableThead>{children}</TableThead>,
          tbody: ({ children }) => <TableTbody>{children}</TableTbody>,
          tr: ({ children }) => <TableTr>{children}</TableTr>,
          th: ({ children, style }) => <TableTh style={style}>{children}</TableTh>,
          td: ({ children, style }) => <TableTd style={style}>{children}</TableTd>,
        },
      })}
    </Typography>
  )

  return { body, headings }
}
