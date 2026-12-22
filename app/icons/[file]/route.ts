import sharp from "sharp"
import { iconSvg, icons, touchIcon } from "../../../src/pwa.ts"

/* The icons are drawn by the build, so no image file is committed. */

export const dynamic = "force-static"
export const dynamicParams = false

const drawn = [...icons, touchIcon].map(({ file, size }) => ({ name: file.replace("icons/", ""), size }))

export function generateStaticParams(): { file: string }[] {
  return drawn.map(({ name }) => ({ file: name }))
}

export async function GET(_request: Request, { params }: Readonly<{ params: Promise<{ file: string }> }>): Promise<Response> {
  const { file } = await params
  const icon = drawn.find(({ name }) => name === file)
  if (icon === undefined) throw new Error(`no icon ${file}`)
  const image = await sharp(Buffer.from(iconSvg)).resize(icon.size, icon.size).png().toBuffer()

  return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/png" } })
}
