import { Alert, Anchor, TableScrollContainer, Typography } from "@mantine/core"
import { Info, TriangleAlert } from "lucide-react"
import type { ReactNode } from "react"
import ReactMarkdown from "react-markdown"
import rehypeSlug from "rehype-slug"
import remarkGfm from "remark-gfm"
import { alertProperty, remarkAlerts } from "../../src/markdown.ts"
import { checkedLink } from "../../src/site.ts"
import { wrapped } from "../_theme/elements.css.ts"

const warnings: ReadonlySet<string> = new Set(["warning", "caution"])

/** Contributors' Markdown. Any HTML in it is shown as the text it is, and an address that could run code is dropped. */
export function Markdown({ source, path }: Readonly<{ source: string; path: string }>): ReactNode {
  return (
    <Typography>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkAlerts]}
        rehypePlugins={[rehypeSlug]}
        components={{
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
          table: ({ children }) => (
            <TableScrollContainer minWidth={0} type="native">
              <table>{children}</table>
            </TableScrollContainer>
          ),
        }}
      >
        {source}
      </ReactMarkdown>
    </Typography>
  )
}
