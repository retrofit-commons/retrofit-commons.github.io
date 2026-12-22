import type { ReactNode } from "react"
import { Info, TriangleAlert } from "lucide-react"
import ReactMarkdown from "react-markdown"
import rehypeSlug from "rehype-slug"
import remarkGfm from "remark-gfm"
import { alertProperty, remarkAlerts } from "../../src/markdown.ts"
import { checkedLink } from "../../src/site.ts"

const warnings: ReadonlySet<string> = new Set(["warning", "caution"])

/** Contributors' Markdown. Any HTML in it is shown as the text it is, and an address that could run code is dropped. */
export function Markdown({ source, path }: Readonly<{ source: string; path: string }>): ReactNode {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkAlerts]}
      rehypePlugins={[rehypeSlug]}
      components={{
        a: ({ href, children, id, title }) => (
          <a id={id} title={title} href={href === undefined || href === "" ? undefined : checkedLink(href, path)}>
            {children}
          </a>
        ),
        blockquote: ({ node, children }) => {
          const alert = node?.properties[alertProperty]
          if (typeof alert !== "string") return <blockquote>{children}</blockquote>
          const Icon = warnings.has(alert) ? TriangleAlert : Info

          return (
            <blockquote className="alert">
              <p>
                <Icon size={16} aria-hidden="true" />
                <strong>{alert.charAt(0).toUpperCase() + alert.slice(1)}</strong>
              </p>
              {children}
            </blockquote>
          )
        },
        table: ({ children }) => (
          <div className="wide">
            <table>{children}</table>
          </div>
        ),
      }}
    >
      {source}
    </ReactMarkdown>
  )
}
