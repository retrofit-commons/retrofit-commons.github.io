import { style } from "@vanilla-extract/css"

/* The icons are drawn by the stylesheet, since a table repeats them on every row and an inline drawing would be repeated with them. */

export const actions = style({ display: "inline-flex" })

export const room = style({ display: "inline-block", width: 24, height: 24 })
export const rooms = style({ display: "inline-block", width: 48, height: 24 })

const button = style({ display: "inline-flex", width: 24, height: 24, alignItems: "center", justifyContent: "center", color: "var(--mantine-color-anchor)" })

/** An outline of a 24 by 24 drawing, 14 pixels square, in the colour of the text around it. */
function mark(paths: string): string {
  const drawing = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'>${paths}</svg>`

  return style({ "::before": { content: '""', display: "inline-block", width: 14, height: 14, backgroundColor: "currentColor", mask: `url("data:image/svg+xml,${encodeURIComponent(drawing)}") center / contain no-repeat` } })
}

// Lucide's "message-square-warning", "file-text", "file-plus-2" and "folder".
const warning = "<path d='M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z'/><path d='M12 15h.01'/><path d='M12 7v4'/>"
const page = "<path d='M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z'/><path d='M14 2v5a1 1 0 0 0 1 1h5'/><path d='M10 9H8'/><path d='M16 13H8'/><path d='M16 17H8'/>"

export const correctMark = mark(warning)
export const sourceMark = mark(page)
export const addMark = mark("<path d='M11.35 22H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v5.35'/><path d='M14 2v5a1 1 0 0 0 1 1h5'/><path d='M14 19h6'/><path d='M17 16v6'/>")
export const folderMark = mark("<path d='M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z'/>")

/** A button showing a mark, in the link's colour. */
const shown = (name: string): string => style([button, name])

export const correct = shown(correctMark)
export const source = shown(sourceMark)
