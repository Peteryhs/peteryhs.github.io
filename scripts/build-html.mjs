import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname } from 'node:path'
import { build } from 'vite'

// Keep the deployable dist/ build separate, including its lazy case study chunk.
const { output } = await build({
  build: {
    write: false,
    copyPublicDir: false,
    assetsInlineLimit: Infinity,
    cssCodeSplit: false,
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
const entry = output.find(file => file.isEntry)
const css = output.find(file => file.fileName.endsWith('.css'))
const html = output.find(file => file.fileName === 'index.html')

// Vite already inlined imported fonts. Public assets are root-relative literals
// in this site, including in the compiled case studies and CSS backgrounds.
const types = {
  '.ico': 'image/x-icon', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.pdf': 'application/pdf',
}
const dataUrl = path => {
  const type = types[extname(path)]
  if (!type) throw new Error(`Unsupported public asset: ${path}`)
  return `data:${type};base64,${readFileSync('public' + path, 'base64')}`
}

// Reuse one URL per asset. Browsers block navigation to top-level data: PDFs,
// so give the résumé a blob URL for the lifetime of the document.
const assets = new Map()
const js = entry.code.replace(/(['"`])(\/[\w/-]+\.[a-z0-9]+)\1/g, (_, quote, path) => {
  if (!assets.has(path)) {
    const data = dataUrl(path)
    const value = path.endsWith('.pdf')
      ? `URL.createObjectURL(new Blob([Uint8Array.from(atob("${data.split(',')[1]}"), c => c.charCodeAt(0))], { type: "application/pdf" }))`
      : JSON.stringify(data)
    assets.set(path, value)
  }
  return `portfolioAssets[${JSON.stringify(path)}]`
})
const dictionary = [...assets].map(([path, value]) => `${JSON.stringify(path)}:${value}`).join(',')
const script = `const portfolioAssets = {${dictionary}}\n${js}`.replace(/<\/script/gi, '<\\/script')
const styles = css.source.replace(/url\((['"]?)(\/[\w/-]+\.\w+)\1\)/g, (_, quote, path) => `url("${dataUrl(path)}")`)
const page = html.source
  .replace(/href="(\/[\w/-]+\.(?:png|ico|svg))"/g, (_, path) => `href="${dataUrl(path)}"`)
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${styles}</style>`)
  .replace(/<script type="module"[^>]*><\/script>/, () => `<script type="module">${script}</script>`)

if (!page.includes(script) || !page.includes(styles)) throw new Error('Missing Vite entry or stylesheet')
mkdirSync('standalone', { recursive: true })
writeFileSync('standalone/Peter-Shao.html', page)
console.log('Wrote standalone/Peter-Shao.html')
