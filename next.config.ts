import type { NextConfig } from "next"

/* A static export for GitHub Pages, which serves "page.html" at "/page", so addresses need no extension. */
const config: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  poweredByHeader: false,
  // Types are checked by the project's own command, which covers every file.
  typescript: { ignoreBuildErrors: true },
  agentRules: false,
  // Otherwise "next dev" appends upgrade instructions to the README.
  experimental: { agentUpgrade: false },
}

export default config
