import sharp from "sharp"
import { site } from "../../../src/site.ts"
import { cardOwner, cardPath, cardSvg } from "../../../src/social.ts"

/* Each page's link preview image, drawn by the build. */

export const dynamic = "force-static"
export const dynamicParams = false

const images = (): Map<string, { title: string; description: string }> => {
  const { routes } = site()

  return new Map([...routes.values()].map((route) => cardOwner(routes, route)).map((route) => [cardPath(route.path), route]))
}

export function generateStaticParams(): { path: string[] }[] {
  return [...images().keys()].map((file) => ({ path: file.split("/").slice(1) }))
}

let drawings: ReturnType<typeof images> | undefined

export async function GET(_request: Request, { params }: Readonly<{ params: Promise<{ path: string[] }> }>): Promise<Response> {
  const file = `og/${(await params).path.join("/")}`
  drawings ??= images()
  const card = drawings.get(file)
  if (card === undefined) throw new Error(`no page for ${file}`)
  // A card is flat colour and text, so a palette draws it the same at a fraction of the size.
  const image = await sharp(Buffer.from(cardSvg(card))).png({ palette: true }).toBuffer()

  return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/png" } })
}
