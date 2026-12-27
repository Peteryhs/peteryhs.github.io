import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { projectPage } from '../scripts/projectPages.ts'
import { projectsData } from '../src/content/projects.ts'

const html = readFileSync('index.html', 'utf8')

test('every breakdown page describes its own project', () => {
  for (const project of projectsData) {
    const page = projectPage(html, project)
    assert.ok(page.includes(`<title>${project.name} · Peter Shao</title>`))
    assert.ok(page.includes(`<link rel="canonical" href="https://peteryhs.com/work/${project.slug}" />`))
    assert.ok(page.includes(`property="og:url" content="https://peteryhs.com/work/${project.slug}"`))
    assert.ok(page.includes(`property="og:image" content="https://peteryhs.com/share/${project.slug}.png"`))
    assert.ok(!page.includes('share/site.png'), 'still uses the homepage picture')
    assert.ok(existsSync(`public/share/${project.slug}.png`), `run node scripts/share-images.mjs for ${project.slug}`)
  }
})

test('the homepage has its own preview picture', () => {
  assert.equal(html.split('https://peteryhs.com/share/site.png').length - 1, 2)
  assert.ok(existsSync('public/share/site.png'))
})

test('text is escaped inside attributes', () => {
  const page = projectPage(html, { ...projectsData[0], name: 'A "B" <C> & $1', description: '"quoted"' })
  assert.ok(page.includes('<title>A &quot;B&quot; &lt;C&gt; &amp; $1 · Peter Shao</title>'))
  assert.ok(page.includes('name="description" content="&quot;quoted&quot;"'))
})
