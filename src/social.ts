export const siteUrl = "https://retrofit-commons.github.io"
export const siteName = "Retrofit Commons"

const cardSize = { width: 1200, height: 630 }

export interface SocialPage {
  /** Path of the page's Markdown file within the site, after rewrites, such as "hosts/index.md". */
  relativePath: string
  title: string
  description: string
}

export type MetaTag = ["meta", Record<string, string>]

/** The address the built site serves a page at: an index page at its folder, any other page with ".html". */
export function pageUrl(relativePath: string): string {
  const path = relativePath.replace(/(^|\/)index\.md$/, "$1").replace(/\.md$/, ".html")

  return `${siteUrl}/${path}`
}

/** Where the build writes a page's preview image, relative to the site root. */
export function cardPath(relativePath: string): string {
  return `og/${relativePath.replace(/\.md$/, ".png")}`
}

/** Open Graph and Twitter card tags, which link previews read. */
export function socialTags({ relativePath, title, description }: SocialPage): MetaTag[] {
  const openGraph = {
    "og:type": "website",
    "og:site_name": siteName,
    "og:locale": "en_GB",
    "og:title": title,
    "og:description": description,
    "og:url": pageUrl(relativePath),
    "og:image": `${siteUrl}/${cardPath(relativePath)}`,
    "og:image:type": "image/png",
    "og:image:width": String(cardSize.width),
    "og:image:height": String(cardSize.height),
    "og:image:alt": `${title}: ${description}`,
  }

  return [
    ...Object.entries(openGraph).map(([property, content]): MetaTag => ["meta", { property, content }]),
    ["meta", { name: "twitter:card", content: "summary_large_image" }],
  ]
}

/** Breaks text into at most `lines` lines of about `width` characters, ending the last with an ellipsis when text is left over. */
export function wrap(text: string, width: number, lines: number): string[] {
  const wrapped: string[] = []
  for (const word of text.split(/\s+/).filter((part) => part !== "")) {
    const last = wrapped.at(-1)
    if (last !== undefined && `${last} ${word}`.length <= width) wrapped[wrapped.length - 1] = `${last} ${word}`
    else wrapped.push(word)
  }
  if (wrapped.length <= lines) return wrapped

  return [...wrapped.slice(0, lines - 1), `${wrapped[lines - 1] ?? ""}…`]
}

// Page titles and descriptions come from contributors, so none of their text may be read as markup.
function escapeXml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;")
}

const margin = 80
const banner = { size: 34, top: 130 }
const title = { size: 76, leading: 88, width: 24, lines: 2, top: 250 }
const body = { size: 36, leading: 50, width: 56, lines: 3, gap: 30 }

/** The SVG drawing of one page's preview image. */
export function cardSvg(page: Readonly<Pick<SocialPage, "title" | "description">>): string {
  const titleLines = wrap(page.title, title.width, title.lines)
  const bodyTop = title.top + titleLines.length * title.leading + body.gap
  const text = (lines: readonly string[], top: number, leading: number, attributes: string): string =>
    lines.map((line, index) => `<text x="${String(margin)}" y="${String(top + index * leading)}" ${attributes}>${escapeXml(line)}</text>`).join("")

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${String(cardSize.width)}" height="${String(cardSize.height)}">`,
    `<rect width="100%" height="100%" fill="#1b1b1f"/>`,
    `<g font-family="Helvetica, Arial, 'DejaVu Sans', sans-serif">`,
    // The home page is titled with the site's name, so a banner would only repeat it.
    text(page.title === siteName ? [] : [siteName], banner.top, 0, `font-size="${String(banner.size)}" fill="#a8b1ff"`),
    text(titleLines, title.top, title.leading, `font-size="${String(title.size)}" font-weight="bold" fill="#ffffff"`),
    text(wrap(page.description, body.width, body.lines), bodyTop, body.leading, `font-size="${String(body.size)}" fill="#c9c9d1"`),
    `</g></svg>`,
  ].join("")
}
