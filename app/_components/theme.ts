export const themeKey = "theme"

/** Applies a theme chosen earlier. Without one the stylesheet follows the system. Storage may be refused, which leaves the system's theme. */
export const themeScript = `try{var t=localStorage.getItem("${themeKey}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}`
