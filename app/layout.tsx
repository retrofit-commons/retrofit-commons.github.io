import { ColorSchemeScript, mantineHtmlProps } from "@mantine/core"
import type { Metadata, Viewport } from "next"
import type { ReactNode } from "react"
import { favicon, touchIcon } from "../src/pwa.ts"
import { siteDescription, siteName, siteUrl } from "../src/social.ts"
import { site } from "../src/site.ts"
import { unitKeys } from "../src/unit.ts"
import { CarryUnit } from "./_components/carry-unit.tsx"
import { ServiceWorker } from "./_components/service-worker.tsx"
import { Providers } from "./_theme/providers.tsx"
import { colorSchemeKey } from "./_theme/scheme.ts"
import "@mantine/core/styles.css"

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: siteName,
  description: siteDescription,
  icons: { icon: { url: `/${favicon.file}`, type: favicon.type }, apple: `/${touchIcon.file}` },
}

export const viewport: Viewport = { themeColor: "#242424", width: "device-width", initialScale: 1 }

export default function Layout({ children }: Readonly<{ children: ReactNode }>): ReactNode {
  return (
    <html lang="en-GB" {...mantineHtmlProps}>
      <head>
        {/* The site has its own dark theme, which Dark Reader would repaint and get wrong. */}
        <meta name="darkreader-lock" />
        {/* Sets the chosen scheme before the first paint, so that it does not flash. */}
        <ColorSchemeScript defaultColorScheme="auto" localStorageKey={colorSchemeKey} />
      </head>
      <body>
        <Providers>{children}</Providers>
        <ServiceWorker />
        <CarryUnit keys={unitKeys(site().model)} />
      </body>
    </html>
  )
}
