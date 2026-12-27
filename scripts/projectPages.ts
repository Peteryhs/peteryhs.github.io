import type { Plugin } from 'vite'
import { SITE_TITLE, SITE_URL, projectTitle } from '../src/content/meta.ts'
import { projectsData, type ProjectItem } from '../src/content/projects.ts'

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** index.html with one project's title, description, address and preview image. */
export function projectPage(html: string, project: ProjectItem): string {
  const title = escapeHtml(projectTitle(project.name))
  const description = escapeHtml(project.description)
  const url = `${SITE_URL}/work/${project.slug}`
  const image = `${SITE_URL}/share/${project.slug}.png`

  const swap = (page: string, pattern: RegExp, value: string) => {
    if (!pattern.test(page)) throw new Error(`index.html has nothing matching ${pattern}`)
    return page.replace(pattern, (_, before: string, after: string) => before + value + after)
  }
  const meta = (page: string, name: string, value: string) =>
    swap(page, new RegExp(`(<meta (?:name|property)="${name}" content=")[^"]*(")`), value)

  let page = swap(html, new RegExp(`(<title>)${SITE_TITLE}(</title>)`), title)
  page = swap(page, /(<link rel="canonical" href=")[^"]*(")/, url)
  page = meta(page, 'og:type', 'article')
  page = meta(page, 'og:url', url)
  for (const name of ['og:title', 'twitter:title']) page = meta(page, name, title)
  for (const name of ['description', 'og:description', 'twitter:description']) page = meta(page, name, description)
  for (const name of ['og:image', 'twitter:image']) page = meta(page, name, image)
  return meta(page, 'og:image:alt', escapeHtml(`${project.name}: ${project.tagline}`))
}

/**
 * Link previews never run the app, so every breakdown gets its own HTML file.
 * work/<slug>.html answers at /work/<slug> on Cloudflare and on GitHub Pages.
 */
export function projectPages(): Plugin {
  return {
    name: 'project-pages',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const index = bundle['index.html']
        if (index?.type !== 'asset') throw new Error('index.html is missing from the build')
        const html = String(index.source)
        for (const project of projectsData) {
          this.emitFile({ type: 'asset', fileName: `work/${project.slug}.html`, source: projectPage(html, project) })
        }
      },
    },
  }
}
