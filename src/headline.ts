/* The titles that search results and link previews show, which cut off long ones. */

/** The longest title that search results, X and LinkedIn all show whole. */
export const titleLimit = 60

const ellipsis = "…"

// How much of the end of a title is kept when its middle is left out: enough to tell it apart, with room left for how it starts.
const shortestEnd = 20
const longestEnd = 45

/** The start of `text`, at most `length` characters long, ending between two words where one falls in its second half. */
function head(text: string, length: number): string {
  const space = text.lastIndexOf(" ", length)

  return text.slice(0, space > length / 2 ? space : length).replace(/[\s,:;([-]+$/, "")
}

/** The end of `text`, at most `length` characters long, starting between two words where one falls in its first half. */
function tail(text: string, length: number): string {
  const from = text.length - length
  const space = text.indexOf(" ", from - 1)

  return text.slice(space !== -1 && space + 1 - from < length / 2 ? space + 1 : from)
}

const cutEnd = (title: string): string => `${head(title, titleLimit - ellipsis.length)}${ellipsis}`

function cutMiddle(title: string, kept: number): string {
  const end = tail(title, kept)

  return `${head(title, titleLimit - ellipsis.length - 1 - end.length)}${ellipsis} ${end}`
}

/** Ways to shorten a title, from the one that reads best. */
function* cuts(title: string, startIsShared: boolean): Generator<string> {
  if (!startIsShared) yield cutEnd(title)
  // Titles that start alike are told apart by how they end.
  for (let kept = shortestEnd; kept < longestEnd; kept += 1) yield cutMiddle(title, kept)
  for (let number = 2; ; number += 1) {
    const mark = ` (${String(number)})`
    yield `${head(title, titleLimit - ellipsis.length - mark.length)}${ellipsis}${mark}`
  }
}

/**
 * A title of at most `titleLimit` characters for each title, keyed by the title it shortens. Titles that differ stay different, and a title that already fits is left as it is.
 */
export function headlines(titles: Readonly<Iterable<string>>): Map<string, string> {
  const distinct = [...new Set(titles)].sort()
  const long = distinct.filter((title) => title.length > titleLimit)
  const starts = Map.groupBy(long, cutEnd)
  const found = new Map(distinct.filter((title) => title.length <= titleLimit).map((title) => [title, title]))
  const taken = new Set(found.values())
  for (const title of long) {
    for (const cut of cuts(title, (starts.get(cutEnd(title))?.length ?? 0) > 1)) {
      if (taken.has(cut)) continue
      found.set(title, cut)
      taken.add(cut)
      break
    }
  }

  return found
}

/** The `<title>` of a page: its headline, followed by the site's name where both fit. */
export function documentTitle(headline: string, siteName: string): string {
  const full = `${headline} | ${siteName}`

  return headline === siteName || full.length > titleLimit ? headline : full
}
