"use client"

import { ActionIcon, Box, Flex, List, NavLink, Text } from "@mantine/core"
import { ChevronDown, ChevronRight } from "lucide-react"
import { type ReactNode, useEffect, useRef, useState } from "react"
import { type Branch, childrenAt } from "../../src/navigation.ts"

let loading: Promise<Branch[]> | undefined

const isTree = (value: unknown): value is Branch[] => Array.isArray(value) && value.every((item: unknown) => typeof item === "object" && item !== null && "text" in item)

/** The whole tree, fetched once, when a branch this page does not carry is first opened. */
async function full(): Promise<Branch[]> {
  // A failure is forgotten, so that the next try fetches again.
  loading ??= fetch("/navigation.json").then(async (response): Promise<Branch[]> => {
    if (!response.ok) throw new Error(`navigation.json: ${String(response.status)}`)

    const tree: unknown = await response.json()
    if (!isTree(tree)) throw new Error("navigation.json is not a tree of pages")

    return tree
  }).catch((error: unknown) => {
    loading = undefined
    throw error
  })

  return loading
}

function Group({ item, trail, path }: Readonly<{ item: Branch; trail: readonly string[]; path: string }>): ReactNode {
  const [open, setOpen] = useState(item.items !== undefined)
  const [children, setChildren] = useState(item.items)
  const [partial, setPartial] = useState(item.closed === true && item.items !== undefined)
  const [failed, setFailed] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const here = [...trail, item.text]
  const load = (): void => {
    void full()
      .then((tree) => {
        // The button that asked goes away with the rest still to show, so focus moves to the list.
        if (partial) list.current?.focus()
        // The failure stays until the retry succeeds, so that its button keeps focus.
        setFailed(false)
        setChildren(childrenAt(tree, here))
        setPartial(false)
      })
      .catch(() => {
        setFailed(true)
      })
  }
  const toggle = (): void => {
    setOpen(!open)
    if (children === undefined) load()
  }
  const Chevron = open ? ChevronDown : ChevronRight

  return (
    <li>
      {item.link === undefined ? (
        <NavLink component="button" type="button" aria-expanded={open} label={item.text} leftSection={<Chevron size={14} aria-hidden="true" />} onClick={toggle} />
      ) : (
        <Flex align="center">
          <ActionIcon size="sm" aria-expanded={open} aria-label={`Show pages under ${item.text}`} onClick={toggle}>
            <Chevron size={14} aria-hidden="true" />
          </ActionIcon>
          <Leaf item={item} link={item.link} path={path} />
        </Flex>
      )}
      {open && children !== undefined ? (
        <Box pl="sm" ref={list} tabIndex={-1}>
          <Tree items={children} trail={here} path={path} />
          {partial ? <NavLink component="button" type="button" label={`Show all under ${item.text}`} onClick={load} /> : null}
        </Box>
      ) : null}
      {open && failed ? <NavLink component="button" type="button" label={`Could not load ${item.text}. Try again`} onClick={load} /> : null}
    </li>
  )
}

function Leaf({ item, link, path }: Readonly<{ item: Branch; link: string; path: string }>): ReactNode {
  return <NavLink href={link} label={item.text} active={link === path} aria-current={link === path ? "page" : undefined} />
}

function Tree({ items, trail, path }: Readonly<{ items: readonly Branch[]; trail: readonly string[]; path: string }>): ReactNode {
  return (
    <List listStyleType="none" spacing={0}>
      {items.map((item) =>
        item.items === undefined && item.closed !== true ? (
          <li key={item.link ?? item.text}>{item.link === undefined ? <Text size="sm">{item.text}</Text> : <Leaf item={item} link={item.link} path={path} />}</li>
        ) : (
          <Group key={item.link ?? item.text} item={item} trail={trail} path={path} />
        ),
      )}
    </List>
  )
}

/** Drawn once the page is in the browser: the page already carries the tree as data, and drawing it into every page as well takes the built site towards GitHub Pages' size limit. */
export function Sidebar({ items, path }: Readonly<{ items: readonly Branch[]; path: string }>): ReactNode {
  const [mounted, setMounted] = useState(false)
  useEffect(() => { setMounted(true) }, [])

  return (
    <nav aria-label="Pages">
      {mounted ? <Tree items={items} trail={[]} path={path} /> : null}
    </nav>
  )
}
