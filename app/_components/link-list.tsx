import { Anchor, List, ListItem } from "@mantine/core"
import type { ReactNode } from "react"
import type { Link } from "../../src/derive.ts"

/** Links one under another. */
export function LinkList({ links }: Readonly<{ links: readonly Link[] }>): ReactNode {
  return (
    <List size="sm" withPadding>
      {links.map(({ text, link }) => (
        <ListItem key={link}>
          <Anchor href={link} inherit>
            {text}
          </Anchor>
        </ListItem>
      ))}
    </List>
  )
}
