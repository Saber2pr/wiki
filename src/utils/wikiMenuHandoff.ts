// Capture native menu changes made while the client bundle was downloading.
export const captureWikiMenuHandoff = () => {
  const aside = document.querySelector<HTMLElement>('#root-pre .ssr-wiki-menu')
  if (!aside) return
  const native = !!aside.querySelector('[data-wiki-tree="1"]')
  if (native) window.__expandDirs = Array.from(aside.querySelectorAll<HTMLDetailsElement>('details[data-wiki-path]'))
    .filter(node => node.open).map(node => node.getAttribute('data-wiki-path') || '').filter(Boolean)
  const mobile = document.documentElement.clientWidth <= 740
  const panel = aside.querySelector<HTMLInputElement>('#ssr-directory-toggle')
  return { native, open: mobile && !!panel?.checked,
    scrollTop: (mobile ? aside.querySelector('nav') : aside)?.scrollTop || 0 }
}
