import type { NavigationItem } from "./derive.ts"

/** A navigation entry as one page carries it: `closed` marks children left out, to be read from the full tree when asked for. */
export interface Branch {
  text: string
  link?: string
  items?: Branch[]
  closed?: true
}

const holds = (item: Readonly<NavigationItem>, path: string): boolean =>
  (item.link !== undefined && (path === item.link || path.startsWith(`${item.link}/`))) || (item.items?.some((each) => holds(each, path)) ?? false)

/** The most entries a page carries under one heading: a longer list is read from the full tree, so that pages do not grow with their siblings. */
const longest = 30

/**
 * The tree with only the branch that leads to `path` filled in, so that what every page carries grows with that branch and not with every record.
 */
export function prune(items: readonly NavigationItem[], path: string): Branch[] {
  return items.map((item): Branch => {
    if (item.items === undefined) return item
    const { items: children, ...rest } = item

    if (!holds(item, path)) return { ...rest, closed: true }
    if (children.length <= longest) return { ...rest, items: prune(children, path) }

    return { ...rest, closed: true, items: prune(children.filter((child) => holds(child, path)), path) }
  })
}

/** The children of the entry reached from the top by the entries named in `trail`. */
export function childrenAt(items: readonly Branch[], trail: readonly string[]): Branch[] {
  return trail.reduce<Branch[]>((list, text) => list.find((item) => item.text === text)?.items ?? [], [...items])
}
