import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FolderBadges } from '../src/components/FolderBadges'

describe('Hobby folders', () => {
  it('loads its pictures only once someone reaches for a folder', () => {
    const { container } = render(<FolderBadges />)
    expect(container.querySelectorAll('img')).toHaveLength(0)
    fireEvent.pointerEnter(screen.getByRole('button', { name: 'Photos' }))
    expect(container.querySelectorAll('img')).toHaveLength(3)
    fireEvent.focus(screen.getByRole('button', { name: 'GEFA 2024' }))
    expect(container.querySelectorAll('img')).toHaveLength(6)
  })

  it('closes on Escape without triggering other Escape shortcuts', async () => {
    render(<FolderBadges />)
    const folder = screen.getByRole('button', { name: 'Photos' })
    fireEvent.click(folder)
    expect(folder).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByAltText('The Bund Waterfront')).toBeInTheDocument()
    // fireEvent returns false when the event was cancelled.
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(false)
    expect(folder).toHaveAttribute('aria-expanded', 'false')
    await waitFor(() => expect(screen.queryByAltText('The Bund Waterfront')).toBeNull())
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(true)
  })
})

describe('Breakdown addresses', () => {
  const load = async (url: string) => {
    window.history.replaceState(null, '', url)
    vi.resetModules()
    return import('../src/hooks/useRoute')
  }
  afterEach(() => window.history.replaceState(null, '', '/'))

  it('opens a real path', async () => {
    const { getRoute, projectHref } = await load('/work/sun-systems')
    expect(getRoute()).toEqual({ name: 'project', slug: 'sun-systems' })
    expect(projectHref('sun-systems')).toBe('/work/sun-systems')
  })

  it('still opens old hash links and tidies the address', async () => {
    const { getRoute } = await load('/?from=cv#/work/ai-detector')
    expect(getRoute()).toEqual({ name: 'project', slug: 'ai-detector' })
    expect(window.location.pathname + window.location.search + window.location.hash).toBe('/work/ai-detector?from=cv')
  })

  it('sends unknown projects home and leaves section links alone', async () => {
    expect((await load('/work/nope')).getRoute()).toEqual({ name: 'home' })
    expect(window.location.pathname).toBe('/')
    expect((await load('/#contact')).getRoute()).toEqual({ name: 'home' })
    expect(window.location.hash).toBe('#contact')
  })

  it('returns to the home address after a direct visit', async () => {
    const { getRoute, goHome } = await load('/work/sun-systems')
    act(() => goHome())
    expect(getRoute()).toEqual({ name: 'home' })
    expect(window.location.pathname).toBe('/')
  })
})
