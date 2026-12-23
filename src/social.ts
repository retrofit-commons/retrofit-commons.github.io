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

const margin = 80
const banner = { size: 34, top: 100 }
/** The title is drawn at the first of these sizes at which all of it fits. */
const titleSize = { largest: 76, smallest: 40, step: 6 }
const title = { top: 210, leading: 1.16 }
const body = { size: 36, leading: 50, width: 56, lines: 3, gap: 20 }
/** The lowest baseline that leaves room for descenders. */
const descenderRoom = 40
const lastBaseline = cardSize.height - descenderRoom
/** The mean advance of a bold character as a fraction of the font size, erring wide. */
const characterAdvance = 0.57

/** The title whole, at the largest size that leaves a line for the description below it. */
function fitTitle(text: string): { size: number; leading: number; lines: string[] } {
  for (let size = titleSize.largest; size >= titleSize.smallest; size -= titleSize.step) {
    const leading = Math.round(size * title.leading)
    const lines = wrap(text, Math.floor((cardSize.width - 2 * margin) / (size * characterAdvance)), Number.POSITIVE_INFINITY)
    if (title.top + lines.length * leading + body.gap <= lastBaseline) return { size, leading, lines }
  }
  throw new Error(`"${text}" is too long for a preview image`)
}

/** The SVG drawing of one page's preview image. */
export function cardSvg(page: Readonly<Pick<SocialPage, "title" | "description">>): string {
  const heading = fitTitle(page.title)
  const bodyTop = title.top + heading.lines.length * heading.leading + body.gap
  const bodyLines = Math.min(body.lines, Math.floor((lastBaseline - bodyTop) / body.leading) + 1)
  const text = (lines: readonly string[], top: number, leading: number, attributes: string): string =>
    lines.map((line, index) => `<text x="${String(margin)}" y="${String(top + index * leading)}" ${attributes}>${escapeXml(line)}</text>`).join("")

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${String(cardSize.width)}" height="${String(cardSize.height)}">`,
    `<rect width="100%" height="100%" fill="#1b1b1f"/>`,
    `<g font-family="Helvetica, Arial, 'DejaVu Sans', sans-serif">`,
    // The home page is titled with the site's name, so a banner would only repeat it.
    text(page.title === siteName ? [] : [siteName], banner.top, 0, `font-size="${String(banner.size)}" fill="#a8b1ff"`),
    text(heading.lines, title.top, heading.leading, `font-size="${String(heading.size)}" font-weight="bold" fill="#ffffff"`),
    text(wrap(page.description, body.width, bodyLines), bodyTop, body.leading, `font-size="${String(body.size)}" fill="#c9c9d1"`),
    `</g></svg>`,
  ].join("")
}
