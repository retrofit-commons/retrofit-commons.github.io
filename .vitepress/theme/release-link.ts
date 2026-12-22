import { defineComponent, h, ref } from "vue"
import { age, type Release } from "../../src/release.ts"

declare const __RELEASE__: Release | null

const repository = "https://github.com/retrofit-commons/retrofit-commons.github.io"

export default defineComponent(() => {
  
  if (__RELEASE__ === null) return () => null
  const date = new Date(__RELEASE__.date)
  const released = `Released ${date.toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "UTC" })}`
  // The age is worked out on hover, so a page left open does not show a stale one.
  const title = ref(released)
  const update = (): void => {
    title.value = `${released}, ${age(date, new Date())}`
  }

  return () =>
    h(
      "a",
      {
        href: `${repository}/releases/tag/${__RELEASE__.tag}`,
        title: title.value,
        style: { marginLeft: "12px", fontSize: "13px" },
        onMouseenter: update,
        onFocus: update,
      },
      __RELEASE__.tag,
    )
})
