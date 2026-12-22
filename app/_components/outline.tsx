"use client"

import { Box, TableOfContents, Text } from "@mantine/core"
import { type ReactNode, useEffect, useRef } from "react"
import { headingsChanged, type OutlineHeading } from "./heading.tsx"

const options = { selector: "article h2[id]" }

/** The sections of the page being read. `headings` puts them in the page as built; the page is then read to mark where the reader is. */
export function Outline({ headings }: Readonly<{ headings: readonly OutlineHeading[] }>): ReactNode {
  const reread = useRef<() => void>(() => undefined)
  // Tables worked out in the browser can change the headings after the page is shown.
  useEffect(() => {
    const listen = (): void => { reread.current() }
    window.addEventListener(headingsChanged, listen)

    return () => { window.removeEventListener(headingsChanged, listen) }
  }, [])

  return (
    <Box component="nav" aria-label="On this page" visibleFrom="lg" w="13rem" pos="sticky" top="calc(var(--app-shell-header-height) + 1rem)">
      <Text size="sm" fw={700} mb="xs">
        On this page
      </Text>
      <TableOfContents size="sm" reinitializeRef={reread} scrollSpyOptions={options} initialData={headings.map((heading) => ({ ...heading, depth: 2 }))} getControlProps={({ data: heading }) => ({ component: "a", href: `#${heading.id}`, children: heading.value })} />
    </Box>
  )
}
