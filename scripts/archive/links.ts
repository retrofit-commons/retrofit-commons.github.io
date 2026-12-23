/** Reading the links of the Mercedes-Benz Public Archive: which address is a page to fetch, and which is only to be listed. */

export const base = "https://mercedes-benz-publicarchive.com/marsClassic/"

/** A page or listing to fetch, under the one address that stands for all its variants. */
interface Page { kind: "page", key: string, url: string }
/** A tab of pictures, videos, audio or documents, which is listed with its count and never fetched. */
interface MediaListing { kind: "media-listing", key: string, url: string, label: string }
/** A picture, video, document or other object that has its own kind of address. */
interface Other { kind: "other", key: string, url: string, type: string }
export type Link = Page | MediaListing | Other

const mediaLabel = /^(?:pictures|videos|youtube videos|audios|documents)\b/iu

/** The text of a piece of HTML, without tags. */
const text = (html: string): string => html.replace(/<[^>]*>/gu, " ").replace(/\s+/gu, " ").trim()

/** What one address is, or undefined when it is outside the English archive or names no object. */
const classify = (href: string, label: string): Link | undefined => {
  const address = new URL(href.replaceAll("&amp;", "&"), base)
  const match = /^\/marsClassic\/(?:en\/)?instance\/([a-z]+)(?:\/[^/]*)?\.xhtml$/u.exec(address.pathname)
  const type = match?.[1]
  const oid = address.searchParams.get("oid")
  if (address.origin !== new URL(base).origin || type === undefined || oid === null || !/^\d+$/u.test(oid)) return undefined
  const clean = `${address.origin}${address.pathname}?oid=${oid}`
  if (type !== "ko") return { kind: "other", key: `${type}-${oid}`, url: clean, type }
  const relation = address.searchParams.get("relId")
  const info = address.searchParams.get("resultInfoTypeId")
  if (relation === null || info === null) return { kind: "page", key: oid, url: clean }
  const key = `${oid}-${relation}-${info}`
  const url = `${clean}&relId=${relation}&resultInfoTypeId=${info}`

  return mediaLabel.test(label) ? { kind: "media-listing", key, url, label } : { kind: "page", key, url }
}

/** Every distinct object a page links to. A listing that any of its links names as media is media in all of them. */
export const linksOf = (html: string): Link[] => {
  const found = new Map<string, Link>()
  for (const [, href = "", label = ""] of html.matchAll(/<a\s[^>]*?href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gu)) {
    const link = classify(href, text(label))
    if (link === undefined) continue
    if (found.get(link.key)?.kind !== "media-listing") found.set(link.key, link)
  }

  return [...found.values()]
}

/** The number of rows a page says its listing has, when it has one. */
export const totalRows = (html: string): number | undefined => {
  const match = /totalRow\s*:\s*"(\d+)"/u.exec(html)

  return match?.[1] === undefined ? undefined : Number(match[1])
}
