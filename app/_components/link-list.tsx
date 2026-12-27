import { Anchor, List, ListItem } from "@mantine/core"
import type { ReactNode } from "react"
import type { Link } from "../../src/fits.ts"

/** Links one under another. */
export function LinkList({ links, size }: Readonly<{ links: readonly Link[]; size?: "sm" }>): ReactNode {
  return (
    <List size={size} withPadding>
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
