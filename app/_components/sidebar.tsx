"use client"

import type { ReactNode } from "react"
import { ChevronDown, ChevronRight } from "lucide-react"
import { useState } from "react"
import { type Branch, childrenAt } from "../../src/navigation.ts"

let loading: Promise<Branch[]> | undefined

const isTree = (value: unknown): value is Branch[] => Array.isArray(value) && value.every((item: unknown) => typeof item === "object" && item !== null && "text" in item)

/** The whole tree, fetched once, when a branch this page does not carry is first opened. */
async function full(): Promise<Branch[]> {
  loading ??= fetch("/navigation.json").then(async (response): Promise<Branch[]> => {
    if (!response.ok) throw new Error(`navigation.json: ${String(response.status)}`)

    const tree: unknown = await response.json()
    if (!isTree(tree)) throw new Error("navigation.json is not a tree of pages")

    return tree
  })

  return loading
}

function Group({ item, trail, path }: Readonly<{ item: Branch; trail: readonly string[]; path: string }>): ReactNode {
  const [open, setOpen] = useState(item.closed !== true || trail.length === 0)
  const [children, setChildren] = useState(item.items)
  const here = [...trail, item.text]
  const toggle = (): void => {
    setOpen(!open)
    if (children === undefined) void full().then((tree) => { setChildren(childrenAt(tree, here)) })
  }
  const Chevron = open ? ChevronDown : ChevronRight

  return (
    <li>
      <div className="branch">
        <button type="button" aria-expanded={open} aria-label={item.link === undefined ? undefined : `Show pages under ${item.text}`} onClick={toggle}>
          <Chevron size={14} aria-hidden="true" />
          {item.link === undefined ? <span>{item.text}</span> : null}
        </button>
        {item.link === undefined ? null : <Leaf item={item} link={item.link} path={path} />}
      </div>
      {open && children !== undefined ? <Tree items={children} trail={here} path={path} /> : null}
    </li>
  )
}

function Leaf({ item, link, path }: Readonly<{ item: Branch; link: string; path: string }>): ReactNode {
  return (
    <a href={link} aria-current={link === path ? "page" : undefined}>
      {item.text}
    </a>
  )
}

function Tree({ items, trail, path }: Readonly<{ items: readonly Branch[]; trail: readonly string[]; path: string }>): ReactNode {
  return (
    <ul>
      {items.map((item) =>
        item.items === undefined && item.closed !== true ? (
          <li key={item.link ?? item.text}>{item.link === undefined ? item.text : <Leaf item={item} link={item.link} path={path} />}</li>
        ) : (
          <Group key={item.link ?? item.text} item={item} trail={trail} path={path} />
        ),
      )}
    </ul>
  )
}

export function Sidebar({ items, path }: Readonly<{ items: readonly Branch[]; path: string }>): ReactNode {
  return (
    <nav className="sidebar" aria-label="Pages">
      <Tree items={items} trail={[]} path={path} />
    </nav>
  )
}
