"use client"

import { Box, TableOfContents, Text } from "@mantine/core"
import { useScrollSpy } from "@mantine/hooks"
import { type ReactNode, useEffect } from "react"
import { headingsChanged } from "./heading.tsx"

const options = { selector: "article h2[id]" }

/** The headings of the page being read. They are read from the page, so it needs no second list of them. */
export function Outline(): ReactNode {
  const { data, reinitialize } = useScrollSpy(options)
  // Tables worked out in the browser add their headings after the page is shown.
  useEffect(() => {
    window.addEventListener(headingsChanged, reinitialize)

    return () => { window.removeEventListener(headingsChanged, reinitialize) }
  }, [reinitialize])
  if (data.length < 2) return null

  return (
    <Box component="nav" aria-label="On this page" visibleFrom="lg" w="13rem" pos="sticky" top="calc(var(--app-shell-header-height) + 1rem)">
      <Text size="sm" fw={700} mb="xs">
        On this page
      </Text>
      <TableOfContents key={data.map(({ id }) => id).join(" ")} size="sm" scrollSpyOptions={options} initialData={data} getControlProps={({ data: heading }) => ({ component: "a", href: `#${heading.id}`, children: heading.value })} />
    </Box>
  )
}
