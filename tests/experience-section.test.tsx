import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import {
  ExperienceSection,
  ExperienceTimeline,
  experienceItems,
  type ExperienceItem,
} from '../src/components/ExperienceSection'

// Motion's exit animations never settle in jsdom; the reduced-motion path swaps cards instantly.
vi.mock('motion/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('motion/react')>()),
  useReducedMotion: () => true,
}))

vi.stubGlobal(
  'IntersectionObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return []
    }
  },
)

function itemsWithPhotos(): ExperienceItem[] {
  const items: ExperienceItem[] = JSON.parse(JSON.stringify(experienceItems))
  const stories = items.find((item) => item.id === 'watcloud')!.highlights!
  stories[0].photo.src = '/a.webp'
  stories[2].photo.src = '/c.webp'
  return items
}

const figureByCaption = (container: HTMLElement, caption: string) =>
  [...container.querySelectorAll('figure')].find((figure) =>
    figure.textContent?.includes(caption),
  ) as HTMLElement

describe('Experience section', () => {
  it('opens on the current role with disclosure semantics', () => {
    render(<ExperienceSection />)

    expect(screen.getByRole('button', { name: /CI reliability/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(screen.getByRole('button', { name: /On-call & monitoring/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(screen.getByRole('button', { name: 'Expand Hack the Ridge' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(screen.getByRole('button', { name: 'Now: WATonomous' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(screen.getByRole('button', { name: 'HTR: Hack the Ridge' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(screen.queryByRole('tab')).toBeNull()
    expect(screen.queryByRole('tablist')).toBeNull()
    expect(screen.queryByRole('tabpanel')).toBeNull()
  })

  it('expands a collapsed role from its row', () => {
    render(<ExperienceSection />)
    fireEvent.click(screen.getByRole('button', { name: 'Expand Hack the Ridge' }))

    expect(screen.getByRole('button', { name: 'Expand WATonomous' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Expand Hack the Ridge' })).toBeNull()
    expect(screen.getByRole('button', { name: 'HTR: Hack the Ridge' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
  })

  it('expands a role from its rail node', () => {
    render(<ExperienceSection />)
    fireEvent.click(screen.getByRole('button', { name: 'HTR: Hack the Ridge' }))

    expect(screen.getByRole('button', { name: 'Expand WATonomous' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Expand Hack the Ridge' })).toBeNull()
    expect(screen.getByRole('button', { name: 'HTR: Hack the Ridge' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
  })

  it('keeps one story open and shows its result', () => {
    render(<ExperienceSection />)
    fireEvent.click(screen.getByRole('button', { name: 'HTR: Hack the Ridge' }))
    fireEvent.click(screen.getByRole('button', { name: /^Brand & growth/ }))

    expect(screen.getByRole('button', { name: /^Brand & growth/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(screen.getByRole('button', { name: /^Event web stack/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    const value = screen.getByText('2×')
    expect(value).toBeInTheDocument()
    expect(value.parentElement).toHaveTextContent('registrations')
  })

  it('does not change roles on hover', () => {
    render(<ExperienceSection />)
    const toggle = screen.getByRole('button', { name: 'Expand Hack the Ridge' })
    fireEvent.pointerEnter(toggle, { pointerType: 'mouse' })

    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('button', { name: /CI reliability/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
  })

  it('renders no photo placeholders without images', () => {
    const { container } = render(<ExperienceSection />)

    expect(container.querySelector('figure')).toBeNull()
    expect(screen.queryByText(/photo slot/i)).toBeNull()
  })

  it('renders only stories that have a photo and links them to the accordion', () => {
    const { container } = render(<ExperienceSection items={itemsWithPhotos()} />)

    expect(container.querySelectorAll('figure')).toHaveLength(2)
    expect(figureByCaption(container, 'the cluster')).toHaveAttribute('data-active', 'true')

    fireEvent.click(screen.getByRole('button', { name: 'Show story: Storage governance' }))
    expect(screen.getByRole('button', { name: /^Storage governance/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(figureByCaption(container, 'quota day')).toHaveAttribute('data-active', 'true')

    fireEvent.click(screen.getByRole('button', { name: /^On-call & monitoring/ }))
    expect(figureByCaption(container, 'quota day')).toHaveAttribute('data-active', 'true')
  })

  it('renders all three Hack the Ridge photos and brings the standalone photo to front on click', () => {
    const { container } = render(<ExperienceSection />)
    fireEvent.click(screen.getByRole('button', { name: 'Expand Hack the Ridge' }))

    expect(container.querySelectorAll('figure')).toHaveLength(3)
    expect(figureByCaption(container, 'website')).toHaveAttribute('data-active', 'true')

    fireEvent.click(screen.getByRole('button', { name: 'Show photo: workshops' }))
    expect(figureByCaption(container, 'workshops')).toHaveAttribute('data-active', 'true')

    fireEvent.click(screen.getByRole('button', { name: 'View photo: workshops' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toBeInTheDocument()
    expect(dialog.querySelector('img')).toHaveAttribute('src', '/experience/htr-group.jpg')

    fireEvent.click(screen.getByRole('button', { name: 'Close image' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens a role when the hero asks for it', () => {
    render(<ExperienceSection />)
    act(() => {
      window.dispatchEvent(new CustomEvent('experience:open', { detail: 'hacktheridge' }))
    })

    expect(screen.getByRole('button', { name: 'HTR: Hack the Ridge' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Expand WATonomous' })).toBeInTheDocument()
  })

  it('shows the upcoming invitation', () => {
    render(<ExperienceSection />)

    const link = screen.getByRole('link', { name: 'Get in touch' })
    expect(link).toHaveAttribute('href', '#contact')
    fireEvent.click(link)
    expect(window.location.hash).toBe('')
    expect(screen.getByRole('heading', { name: /Seeking Co-op/ })).toBeInTheDocument()
  })

  it('shows the résumé link when configured', () => {
    render(<ExperienceSection />)

    expect(screen.getByRole('link', { name: /résumé/i })).toHaveAttribute('href', '/resume.pdf')
  })
})

describe('Experience timeline preview', () => {
  it('keeps the original résumé bullets available under Highlights', () => {
    render(<ExperienceTimeline filterId="hacktheridge" />)

    const bullet = screen.getByText(/2× registration growth/)
    expect(bullet).not.toBeVisible()
    fireEvent.click(screen.getByText('Highlights (2)'))
    expect(bullet).toBeVisible()
  })

  it('opens the matching role from the preview', () => {
    const onOpen = vi.fn()
    window.addEventListener('experience:open', onOpen, { once: true })
    render(<ExperienceTimeline filterId="hacktheridge" />)

    fireEvent.click(screen.getByRole('button', { name: 'View Hack the Ridge in Experience' }))
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ detail: 'hacktheridge' }))
  })
})
