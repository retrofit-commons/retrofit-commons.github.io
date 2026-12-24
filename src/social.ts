export const siteUrl = "https://retrofit-commons.github.io"
export const siteName = "Retrofit Commons"
export const siteDescription = "Shared hardware, electronics and modification knowledge for vehicles, appliances and other equipment"

const cardSize = { width: 1200, height: 630 }

export interface SocialPage {
  /** The address of the page within the site, such as "/" or "/systems/can-bus". */
  path: string
  title: string
  description: string
  /** Whether the title already says what the description does, so the preview image leaves the description out. */
  titleSaysAll?: boolean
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

/** The most parts an address has for its page to draw its own preview image: "/items/<maker>/<name>". */
const ownCard = 3

/**
 * The page whose preview image `page` shows. A deeper page, such as a variant of a car, shows that of the nearest page above it, so that images do not grow with every record.
 */
export function cardOwner<Page extends SocialPage>(routes: ReadonlyMap<string, Page>, page: Page): Page {
  const parts = page.path.split("/").filter((part) => part !== "")
  if (parts.length <= ownCard) return page
  const above = parts.map((_part, index) => `/${parts.slice(0, parts.length - 1 - index).join("/")}`)
  const found = above.filter((path) => path.split("/").length - 1 <= ownCard).map((path) => routes.get(path)).find((each) => each !== undefined)
  if (found === undefined) throw new Error(`no page above ${page.path} has a preview image`)

  return found
}

export function socialMetadata({ path, title, description }: SocialPage, card: Readonly<SocialPage> = { path, title, description }): SocialMetadata {
  const image = { url: `${siteUrl}/${cardPath(card.path)}`, type: "image/png", ...cardSize, alt: `${card.title}: ${card.description}` }

  return {
    openGraph: { type: "website", siteName, locale: "en_GB", title, description, url: pageUrl(path), images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  }
}

/** Breaks text into at most `lines` lines of about `width` characters, ending the last with an ellipsis when text is left over. */
export function wrap(text: string, width: number, lines: number, measure: (line: string) => number = (line) => line.length): string[] {
  const wrapped: string[] = []
  for (const word of text.split(/[^\S\u00a0]+/).filter((part) => part !== "")) {
    const last = wrapped.at(-1)
    if (last !== undefined && measure(`${last} ${word}`) <= width) wrapped[wrapped.length - 1] = `${last} ${word}`
    else wrapped.push(word)
  }
  if (wrapped.length <= lines) return wrapped

  return [...wrapped.slice(0, lines - 1), `${wrapped[lines - 1] ?? ""}…`]
}

// Page titles and descriptions come from contributors, so none of their text may be read as markup.
function escapeXml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;")
}

const margin = 64
const banner = { size: 32, top: 76 }
const context = { size: 44, top: 148 }
/** The title is drawn at the first of these sizes at which all of it fits. */
const titleSize = { largest: 112, smallest: 40, step: 4 }
const leadingRatio = 1.12
/** The space between the line above the title and the capitals of its first line. */
const titleGap = 30
const capHeight = 0.73
const body = { size: 34, leading: 46, width: 62, gap: 16 }
/** The lowest baseline that leaves room for descenders. */
const descenderRoom = 36
const lastBaseline = cardSize.height - descenderRoom
/** A description no longer than this shares the line naming the site, leaving its own room to the title. */
const bannerDescription = 30

/** Characters by their advance in Helvetica Bold, in thousandths of the font size. Arial and Liberation Sans share these metrics. */
const advances: Readonly<Record<string, string>> = {
  "238": "'",
  "278": " \u00a0,./I\\ijl",
  "280": "|",
  "333": "!()-:;[]`ft",
  "389": "*r{}",
  "474": '"',
  "500": "z",
  "556": "#$0123456789J_aceksvxy",
  "584": "+<=>^~",
  "611": "?FLTZbdghnopqu",
  "667": "EPSVXY",
  "722": "&ABCDHKNRU",
  "778": "GOQw",
  "833": "M",
  "889": "%m",
  "944": "W",
  "975": "@",
}
const thousandths = 1000
/** For a character the table lacks: the advance of a wide one. */
const otherAdvance = 778
const advanceOf = new Map(Object.entries(advances).flatMap(([advance, characters]) => Array.from(characters, (character) => [character, Number(advance)] as const)))

function textWidth(text: string, size: number): number {
  return (Array.from(text).reduce((sum, character) => sum + (advanceOf.get(character) ?? otherAdvance), 0) * size) / thousandths
}

const lineWidth = cardSize.width - 2 * margin

/** The title whole, at the largest size at which it fits between `top` and `bottom`. */
function fitTitle(text: string, top: number, bottom: number): { size: number; first: number; leading: number; lines: string[] } {
  for (let size = titleSize.largest; size >= titleSize.smallest; size -= titleSize.step) {
    const leading = Math.round(size * leadingRatio)
    const first = top + titleGap + Math.round(size * capHeight)
    const lines = wrap(text, lineWidth, Number.POSITIVE_INFINITY, (line) => textWidth(line, size))
    if (first + (lines.length - 1) * leading <= bottom && lines.every((line) => textWidth(line, size) <= lineWidth)) return { size, first, leading, lines }
  }
  throw new Error(`"${text}" is too long for a preview image`)
}

/** The SVG drawing of one page's preview image. */
export function cardSvg(page: Readonly<Pick<SocialPage, "title" | "description" | "titleSaysAll">>): string {
  // "Item: what of it" puts the item on a line of its own, so that what tells the page from others is drawn largest.
  const split = page.title.indexOf(": ")
  const [above, main] = split === -1 ? ["", page.title] : [page.title.slice(0, split), page.title.slice(split + 2)]
  const aboveLines = above === "" ? [] : wrap(above, lineWidth, Number.POSITIVE_INFINITY, (line) => textWidth(line, context.size))
  const aboveBottom = aboveLines.length === 0 ? banner.top : context.top + (aboveLines.length - 1) * Math.round(context.size * leadingRatio)

  const described = page.titleSaysAll === true ? "" : page.description
  const short = described.length <= bannerDescription
  const bodyText = short ? "" : described
  const bodyLines = wrap(bodyText, body.width, 2)
  const bodyTop = lastBaseline - (bodyLines.length - 1) * body.leading
  const titleBottom = bodyLines.length === 0 ? lastBaseline : bodyTop - body.size - body.gap
  // A model designation such as "E 55" is not broken across lines.
  const heading = fitTitle(main.replaceAll(/\b([A-Z]) (?=\d)/g, "$1\u00a0"), aboveBottom, titleBottom)

  // The home page is titled with the site's name, so a banner would only repeat it.
  const named = [...(page.title === siteName ? [] : [siteName]), ...(short && described !== "" ? [described] : [])].join(" \u00b7 ")
  const text = (lines: readonly string[], top: number, leading: number, attributes: string): string =>
    lines.map((line, index) => `<text x="${String(margin)}" y="${String(top + index * leading)}" ${attributes}>${escapeXml(line)}</text>`).join("")

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${String(cardSize.width)}" height="${String(cardSize.height)}">`,
    `<rect width="100%" height="100%" fill="#1b1b1f"/>`,
    `<g font-family="Helvetica, Arial, 'DejaVu Sans', sans-serif">`,
    text([named], banner.top, 0, `font-size="${String(banner.size)}" fill="#a8b1ff"`),
    text(aboveLines, context.top, Math.round(context.size * leadingRatio), `font-size="${String(context.size)}" font-weight="bold" fill="#c9c9d1"`),
    text(heading.lines, heading.first, heading.leading, `font-size="${String(heading.size)}" font-weight="bold" fill="#ffffff"`),
    text(bodyLines, bodyTop, body.leading, `font-size="${String(body.size)}" fill="#c9c9d1"`),
    `</g></svg>`,
  ].join("")
}
