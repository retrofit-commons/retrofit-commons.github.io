"use client"

import type { ReactNode } from "react"
import { Search as SearchIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { type Hit, search } from "../../src/search.ts"

const limit = 12

/** Pagefind's module is written into the export after the pages, so it is loaded from there and not bundled. */
async function pagefind(): Promise<unknown> {
  const address = "/pagefind/pagefind.js"

  return import(/* webpackIgnore: true */ /* turbopackIgnore: true */ address)
}

export function Search(): ReactNode {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [term, setTerm] = useState("")
  const [found, setFound] = useState<Hit[] | string>([])

  const open = (): void => {
    dialog.current?.showModal()
    input.current?.focus()
  }

  useEffect(() => {
    const key = (event: KeyboardEvent): void => {
      const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement || event.target instanceof HTMLTextAreaElement
      if (((event.ctrlKey || event.metaKey) && event.key === "k") || (event.key === "/" && !typing)) {
        event.preventDefault()
        open()
      }
    }
    window.addEventListener("keydown", key)

    return () => {
      window.removeEventListener("keydown", key)
    }
  }, [])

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
      <button type="button" className="search-button" onClick={open}>
        <SearchIcon size={16} aria-hidden="true" />
        <span>Search</span>
      </button>
      <dialog ref={dialog} className="search" aria-label="Search" onClick={(event) => { if (event.target === dialog.current) dialog.current.close() }}>
        <form method="dialog">
          <input ref={input} type="search" aria-label="Search the site" placeholder="Search" value={term} onChange={(event) => { type(event.target.value) }} />
          <button type="submit">Close</button>
        </form>
        {typeof found === "string" ? <p>{found}</p> : null}
        {Array.isArray(found) && term !== "" && found.length === 0 ? <p>Nothing found.</p> : null}
        <ul>
          {(Array.isArray(found) ? found : []).map((each) => (
            <li key={each.path}>
              <a href={each.path}>
                <strong>{each.title}</strong>
                <span>{each.excerpt.map((piece, index) => (piece.match ? <mark key={index}>{piece.text}</mark> : piece.text))}</span>
              </a>
            </li>
          ))}
        </ul>
      </dialog>
    </>
  )
}
