export const siteUrl = "https://retrofit-commons.github.io"
export const siteName = "Retrofit Commons"
export const siteDescription = "Shared hardware, electronics and modification knowledge for vehicles, appliances and other equipment"

const cardSize = { width: 1200, height: 630 }

export interface SocialPage {
  /** The address of the page within the site, such as "/" or "/systems/can-bus". */
  path: string
  title: string
  description: string
}

export function pageUrl(path: string): string {
  return `${siteUrl}${path}`
}

/** Where the build writes a page's preview image, relative to the site root. */
export function cardPath(path: string): string {
  return `og${path === "/" ? "/index" : path}.png`
}

/** Open Graph and Twitter card values, which link previews read, in the shape of Next's metadata. */
export interface SocialMetadata {
  openGraph: { type: "website"; siteName: string; locale: string; title: string; description: string; url: string; images: CardImage[] }
  twitter: { card: "summary_large_image"; title: string; description: string; images: CardImage[] }
}

interface CardImage {
  url: string
  type: string
  width: number
  height: number
  alt: string
}

export function socialMetadata({ path, title, description }: SocialPage): SocialMetadata {
  const image = { url: `${siteUrl}/${cardPath(path)}`, type: "image/png", ...cardSize, alt: `${title}: ${description}` }

  return {
    openGraph: { type: "website", siteName, locale: "en_GB", title, description, url: pageUrl(path), images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  }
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

/** What a preview card asks its reader to do. */
export const callToAction = "Explore the details →"

const margin = 80
const banner = { size: 34, top: 100 }
const title = { size: 76, leading: 88, width: 24, lines: 2, top: 210 }
const body = { size: 36, leading: 50, width: 56, lines: 3, gap: 20 }
const button = { size: 32, top: 532, width: 400, height: 68, baseline: 577 }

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
    `<rect x="${String(margin)}" y="${String(button.top)}" width="${String(button.width)}" height="${String(button.height)}" rx="12" fill="#a8b1ff"/>`,
    `<text x="${String(margin + button.width / 2)}" y="${String(button.baseline)}" text-anchor="middle" font-size="${String(button.size)}" font-weight="bold" fill="#1b1b1f">${callToAction}</text>`,
    `</g></svg>`,
  ].join("")
}
