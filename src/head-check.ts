import { titleLimit } from "./headline.ts"

/** What an exported page's head gets wrong, given whether the export has a file at an address. */
export function headProblems(html: string, exists: (path: string) => boolean): string[] {
  const tags = [...html.matchAll(/<(?:meta|link) [^>]*>/g)].map(([tag]) => new Map([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, name = "", value = ""]) => [name, value])))
  const content = (key: "property" | "name", value: string): string | undefined => tags.find((tag) => tag.get(key) === value)?.get("content")
  // React writes a character of markup as an entity, which a reader sees as one character.
  const length = (text: string): number => text.replaceAll(/&(?:#x?[\da-f]+|\w+);/gi, "_").length
  const titles = { title: /<title>([^<]*)<\/title>/.exec(html)?.[1], "og:title": content("property", "og:title"), "twitter:title": content("name", "twitter:title") }
  const problems = Object.entries(titles).flatMap(([name, title]) => (title !== undefined && length(title) > titleLimit ? [`${name} is longer than ${String(titleLimit)} characters: ${title}`] : []))
  if (titles.title === undefined) problems.push("has no title")
  const icon = tags.find((tag) => tag.get("rel") === "icon" && tag.get("type") === "image/svg+xml")?.get("href")
  if (icon === undefined) problems.push("links no SVG favicon")
  else if (!exists(icon)) problems.push(`links a favicon that is not there: ${icon}`)

  return problems
}
