"use client"

import { Box, TableOfContents, Text } from "@mantine/core"
import type { ReactNode } from "react"
import type { OutlineHeading } from "./heading.tsx"

const options = { selector: "article h2[id]:not([data-tabled] h2)" }

/** The sections of the text being read. `headings` puts them in the page as built; the page is then read to mark where the reader is. */
export function Outline({ headings }: Readonly<{ headings: readonly OutlineHeading[] }>): ReactNode {
  return (
    <Box component="nav" aria-label="On this page" visibleFrom="lg" w="13rem" pos="sticky" top="calc(var(--app-shell-header-height) + 1rem)">
      <Text size="sm" fw={700} mb="xs">
        On this page
      </Text>
      <TableOfContents size="sm" scrollSpyOptions={options} initialData={headings.map((heading) => ({ ...heading, depth: 2 }))} getControlProps={({ active, data: heading }) => ({ component: "a", href: `#${heading.id}`, "aria-current": active ? "location" : undefined, children: heading.value })} />
    </Box>
  )
}
