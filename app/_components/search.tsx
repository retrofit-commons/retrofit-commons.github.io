"use client"

import { Button, Mark, Modal, NavLink, Text, TextInput } from "@mantine/core"
import { useDisclosure, useHotkeys } from "@mantine/hooks"
import { Search as SearchIcon } from "lucide-react"
import { type ReactNode, useState } from "react"
import { type Hit, search } from "../../src/search.ts"

const limit = 12

/** Pagefind's module is written into the export after the pages, so it is loaded from there and not bundled. */
async function pagefind(): Promise<unknown> {
  const address = "/pagefind/pagefind.js"

  return import(/* webpackIgnore: true */ /* turbopackIgnore: true */ address)
}

export function Search(): ReactNode {
  const [opened, { open, close }] = useDisclosure(false)
  const [term, setTerm] = useState("")
  const [found, setFound] = useState<Hit[] | string>([])

  // The first works while typing in a field, where "/" is a character like any other.
  useHotkeys([["mod+K", open]], [])
  useHotkeys([["/", open]])

  const type = (value: string): void => {
    setTerm(value)
    if (value === "") {
      setFound([])

      return
    }
    void pagefind()
      .then(async (module) => search(module, value, limit))
      .then((hits) => {
        if (hits !== undefined) setFound(hits)
      })
      .catch(() => {
        setFound("Search needs the built site's index, which could not be read.")
      })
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
        {typeof found === "string" ? <Text mt="sm">{found}</Text> : null}
        {Array.isArray(found) && term !== "" && found.length === 0 ? <Text mt="sm">Nothing found.</Text> : null}
        {(Array.isArray(found) ? found : []).map((each) => (
          <NavLink key={each.path} href={each.path} label={each.title} description={each.excerpt.map((piece, index) => (piece.match ? <Mark key={index}>{piece.text}</Mark> : piece.text))} />
        ))}
      </Modal>
    </>
  )
}
