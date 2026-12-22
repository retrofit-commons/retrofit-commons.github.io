"use client"

import type { ReactNode } from "react"
import { useEffect } from "react"

// Next replaces this with its value when it builds.
const production = process.env.NODE_ENV === "production"

/** Registers the worker that makes the site installable and readable offline. A new version takes over without asking. */
export function ServiceWorker(): ReactNode {
  useEffect(() => {
    // The worker is written after the export, so the development server has none.
    if (!production || !("serviceWorker" in navigator)) return undefined
    const replacing = navigator.serviceWorker.controller !== null
    const reload = (): void => {
      if (replacing) window.location.reload()
    }
    navigator.serviceWorker.addEventListener("controllerchange", reload, { once: true })
    void navigator.serviceWorker.register("/sw.js")
    // The first page read loads before any worker can see it, so it is put with the pages here.
    if (!replacing) void navigator.serviceWorker.ready.then(async () => (await caches.open("pages")).add(window.location.href))

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", reload)
    }
  }, [])

  return null
}
