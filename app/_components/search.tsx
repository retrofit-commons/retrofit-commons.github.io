"use client"

import { Button, Mark, Modal, NavLink, Text, TextInput } from "@mantine/core"
import { useDisclosure, useHotkeys } from "@mantine/hooks"
import { Search as SearchIcon } from "lucide-react"
import { type ReactNode, useState } from "react"
import { type Found, search } from "../../src/search.ts"

const limit = 12

/** Pagefind's module is written into the export after the pages, so it is loaded from there and not bundled. */
async function pagefind(): Promise<unknown> {
  const address = "/pagefind/pagefind.js"

  return import(/* webpackIgnore: true */ /* turbopackIgnore: true */ address)
}

export function Search(): ReactNode {
  const [opened, { open, close }] = useDisclosure(false)
  const [term, setTerm] = useState("")
  // The answer and the term it answers, so that nothing is said of a term still being searched.
  const [answer, setAnswer] = useState<{ term: string; found: Found | string }>()

  // The first works while typing in a field, where "/" is a character like any other.
  useHotkeys([["mod+K", open]], [])
  useHotkeys([["/", open]])

  const type = (value: string): void => {
    setTerm(value)
    if (value === "") {
      setAnswer(undefined)

      return
    }
    void pagefind()
      .then(async (module) => search(module, value, limit))
      .then((found) => {
        if (found !== undefined) setAnswer({ term: value, found })
      })
      .catch(() => {
        setAnswer({ term: value, found: "Search needs the built site's index, which could not be read." })
      })
  }
  const found = typeof answer?.found === "object" ? answer.found : undefined
  const status = (): string => {
    if (answer?.term !== term) return ""
    if (typeof answer.found === "string") return answer.found
    if (found === undefined) return ""
    if (found.total === 0) return "Nothing found."
    if (found.total > found.hits.length) return `Showing ${String(found.hits.length)} of ${String(found.total)}. Add words to narrow the search.`

    return `${String(found.total)} found.`
  }

  return (
    <>
      <Button variant="default" size="xs" aria-label="Search" onClick={open} leftSection={<SearchIcon size={16} aria-hidden="true" />} styles={{ section: { marginInlineEnd: 0 } }}>
        <Text inherit visibleFrom="sm" ml={6}>
          Search
        </Text>
      </Button>
      <Modal opened={opened} onClose={close} title="Search" size="lg" closeButtonProps={{ "aria-label": "Close search" }}>
        <TextInput data-autofocus type="search" aria-label="Search the site" placeholder="Search" value={term} onChange={(event) => { type(event.target.value) }} />
        <Text role="status" size="sm" mt="sm">
          {status()}
        </Text>
        {(found?.hits ?? []).map((each) => (
          <NavLink key={each.path} href={each.path} label={each.title} description={each.excerpt.map((piece, index) => (piece.match ? <Mark key={index}>{piece.text}</Mark> : piece.text))} />
        ))}
      </Modal>
    </>
  )
}
