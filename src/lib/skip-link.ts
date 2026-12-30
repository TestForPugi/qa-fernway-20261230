// Pugi: the "Skip to content" link in index.html focuses <main id="main"> without changing the address.
export function wireSkipLink(doc: Document = document): void {
  doc.addEventListener("click", (event) => {
    const link = (event.target as Element | null)?.closest?.("a[data-pugi-skip]")
    const main = doc.getElementById("main")
    if (!link || !main) return
    event.preventDefault()
    if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1")
    main.focus()
    main.scrollIntoView()
  })
}
