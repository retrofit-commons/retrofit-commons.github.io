export interface ExcerptPiece {
  match: boolean
  text: string
}

export interface Hit {
  title: string
  path: string
  excerpt: ExcerptPiece[]
}

const entities: Readonly<Record<string, string>> = { amp: "&", gt: ">", lt: "<", quot: '"', "#39": "'" }

/** Pagefind's excerpt, escaped text with its matches in "mark", as pieces to be rendered as text. */
export function excerptPieces(html: string): ExcerptPiece[] {
  return html.split(/(<mark>.*?<\/mark>)/su).flatMap((part) => {
    const match = part.startsWith("<mark>")
    const text = (match ? part.slice("<mark>".length, -"</mark>".length) : part).replace(/&(amp|gt|lt|quot|#39);/g, (whole, name: string) => entities[name] ?? whole)

    return text === "" ? [] : [{ match, text }]
  })
}

const field = (value: unknown, key: string): unknown => (typeof value === "object" && value !== null && key in value ? Reflect.get(value, key) : undefined)

function string(value: unknown): string {
  if (typeof value !== "string") throw new Error("the search index gave something other than text")

  return value
}

/** One result, as Pagefind returns it once its data is loaded. */
export function hit(data: unknown): Hit {
  // The site's addresses have no extension, and Pagefind names the file.
  return { title: string(field(field(data, "meta"), "title")), path: string(field(data, "url")).replace(/(\/index)?\.html$/, "") || "/", excerpt: excerptPieces(string(field(data, "excerpt"))) }
}

const callable = (value: unknown): value is (...arguments_: readonly unknown[]) => unknown => typeof value === "function"

/** The first `limit` results, and how many there are in all. */
export interface Found {
  hits: Hit[]
  total: number
}

/** Searches with Pagefind's browser module. Undefined when a later search replaced this one before it ran. */
export async function search(pagefind: unknown, term: string, limit: number): Promise<Found | undefined> {
  const debounced = field(pagefind, "debouncedSearch")
  if (!callable(debounced)) throw new Error("this is not Pagefind's module")
  const response: unknown = await debounced(term)
  if (response === null) return undefined
  const results = field(response, "results")
  if (!Array.isArray(results)) throw new Error("the search index gave no results list")

  const hits = await Promise.all(
    results.slice(0, limit).map(async (result: unknown) => {
      const data = field(result, "data")
      if (!callable(data)) throw new Error("a search result has no data")

      return hit(await data())
    }),
  )

  return { hits, total: results.length }
}
