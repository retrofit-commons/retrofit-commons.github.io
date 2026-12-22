import { Title } from "@mantine/core"
import type { ReactNode } from "react"

/** Sent on the window when headings are added after a page is first shown. */
export const headingsChanged = "headings-changed"

/** A section heading as an outline lists it. */
export interface OutlineHeading {
  id: string
  value: string
}

export const anchor = (heading: string): string => heading.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")

export function Heading({ text }: Readonly<{ text: string }>): ReactNode {
  return (
    <Title order={2} id={anchor(text)} mt="xl" mb="sm">
      {text}
    </Title>
  )
}
