import type { Metadata, Viewport } from "next"
import type { ReactNode } from "react"
import { touchIcon } from "../src/pwa.ts"
import { siteDescription, siteName, siteUrl } from "../src/social.ts"
import { ServiceWorker } from "./_components/service-worker.tsx"
import { themeScript } from "./_components/theme.ts"
import "./globals.css"

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: siteName, template: `%s | ${siteName}` },
  description: siteDescription,
  icons: { apple: `/${touchIcon.file}` },
}

export const viewport: Viewport = { themeColor: "#1b1b1f", width: "device-width", initialScale: 1 }

export default function Layout({ children }: Readonly<{ children: ReactNode }>): ReactNode {
  return (
    // The script below sets the chosen theme on this element before React reads it.
    <html lang="en-GB" suppressHydrationWarning>
      <body>
        {/* The site's own fixed text, run before the first paint so that a chosen theme does not flash. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {children}
        <ServiceWorker />
      </body>
    </html>
  )
}
