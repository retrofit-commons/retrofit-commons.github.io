import { Anchor } from "@mantine/core"
import type { ReactNode } from "react"
import type { Source } from "../../src/definitions.ts"

/** A source as its title or address, with when it was read and its archived copy. */
export function Cited({ source: { url, title, retrieved, archive } }: Readonly<{ source: Source }>): ReactNode {
  return (
    <span>
      <Anchor href={url} inherit>
        {title ?? url}
      </Anchor>
      {retrieved === undefined ? "" : `, read ${retrieved}`}
      {archive === undefined ? null : (
        <>
          {" ("}
          <Anchor href={archive} inherit>
            archived
          </Anchor>
          )
        </>
      )}
    </span>
  )
}

/** The address within a page of one of its sources, by its place in the list. */
export const sourceAnchor = (place: number): string => `source-${String(place + 1)}`

/** A source cited from within a page: its number in the page's list of sources, so that a long address is written once. One that is not in the list is given in full. */
export function Referred({ source, listed }: Readonly<{ source: Source; listed: readonly Source[] }>): ReactNode {
  const place = listed.findIndex(({ url }) => url === source.url)

  return place === -1 ? (
    <Cited source={source} />
  ) : (
    <Anchor href={`#${sourceAnchor(place)}`} inherit>
      {` [${String(place + 1)}]`}
    </Anchor>
  )
}
