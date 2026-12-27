import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { CameraGearDock } from '../src/components/CameraGearDock'
import { CommandPalette } from '../src/components/CommandPalette'
import { ContactSection } from '../src/components/ContactSection'
import { CopyChip } from '../src/components/CopyChip'
import { BottomBounceEffect } from '../src/components/BottomBounceEffect'
import { TopicBlock } from '../src/components/hero/TopicBlock'
import { ProjectsSection } from '../src/components/ProjectsSection'
import { projectsData } from '../src/content/projects'
import { END_POEM_LINES } from '../src/content/endPoem'
import { writeClipboard } from '../src/hooks/clipboard'
import { SECRETS } from '../src/hooks/secrets'

vi.mock('../src/hooks/clipboard', () => ({
  writeClipboard: vi.fn(async () => true),
}))

vi.mock('../src/hooks/useGitHubStars', () => ({
  useGitHubStars: () => ({ count: null, status: 'error', updatedAt: null }),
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

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
)

HTMLCanvasElement.prototype.getContext = () => null
Element.prototype.scrollIntoView = () => {}

describe('Hero topic frames', () => {
  it('releases the magnetic cursor while a topic is open and restores it on close', () => {
    const topic = (expanded: boolean) => (
      <TopicBlock id="electronics" expanded={expanded} onSelect={() => {}} />
    )
    const { rerender } = render(topic(false))
    const trigger = screen.getByRole('button', { name: 'electronics' })
    expect(trigger).toHaveAttribute('data-magnetic')
    rerender(topic(true))
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(trigger).not.toHaveAttribute('data-magnetic')
    rerender(topic(false))
    expect(trigger).toHaveAttribute('data-magnetic')
  })
})

describe('ContactSection', () => {
  it('renders one unified board with direct email and every channel', () => {
    const { container } = render(<ContactSection />)

    expect(container.querySelectorAll('.contact-board')).toHaveLength(1)
    const heading = container.querySelector('#contact-heading') as HTMLElement
    expect(heading).toHaveAttribute('tabindex', '-1')
    expect(container.querySelector('.contact-heading-row .contact-clock')).toBeNull()
    expect(container.querySelector('.contact-direct .contact-clock')).not.toBeNull()
    expect(container.querySelector('.contact-status-dot')).toBeNull()
    expect(container.querySelector('.contact-clock')?.textContent).toMatch(/^It’s \d\d:\d\d for me, so I[^·]+(asleep|awake)\.$/)

    const emails = container.querySelectorAll('a[href="mailto:contact@mail.peteryhs.com"]')
    expect(emails).toHaveLength(1)
    expect(emails[0]).toHaveTextContent('Send email')
    const copy = screen.getByRole('button', { name: 'Copy my email address' })
    expect(copy).toHaveTextContent('contact@mail.peteryhs.com')
    expect(copy).toHaveClass('contact-email-link')
    expect(container.querySelector('.contact-actions .contact-copy')).toBeNull()

    const hrefs = [...container.querySelectorAll('a.contact-channel-row')].map((a) => a.getAttribute('href'))
    expect(hrefs).toContain('https://github.com/Peteryhs')
    expect(hrefs).toContain('https://github.com/ShaoRou459')
    expect(hrefs).toContain('https://www.linkedin.com/in/peter-shao-ysh/')
    expect(container.querySelector('#contact-github')).not.toBeNull()
    expect(container.querySelector('#contact-linkedin')).not.toBeNull()
    expect(container.querySelectorAll('.contact-channel-row')).toHaveLength(hrefs.length)
  })

  it('links the résumé PDF when one is configured', () => {
    const { container } = render(<ContactSection />)
    const resume = container.querySelector('#contact-resume') as HTMLAnchorElement | null
    expect(resume).not.toBeNull()
    expect(resume).toHaveAttribute('target', '_blank')
    expect(resume!.getAttribute('href')).toMatch(/\.pdf$/)
  })
})

describe('ProjectsSection', () => {
  const hover = (container: HTMLElement, slug: string) => {
    fireEvent.mouseEnter(container.querySelector(`[data-project-card="${slug}"]`) as HTMLElement)
    act(() => {
      vi.advanceTimersByTime(200)
    })
  }
  const continuum = (root: HTMLElement) => root.querySelector('.projects-continuum-backdrop') as HTMLElement | null

  it('shows full-width cards with the anti-slop copy and both Sun Systems lockups', () => {
    const { container } = render(<ProjectsSection />)

    for (const project of projectsData) {
      expect(screen.getByText(project.description)).toBeInTheDocument()
    }
    expect(screen.getByText(/two plugins for Open WebUI so users stop picking tools by hand/)).toBeInTheDocument()

    expect(container.querySelector('.projects-chain-node')).toBeNull()
    expect(container.querySelector('.project-card-stage-inline')).toBeNull()
    expect(document.querySelector('.projects-stage-hud')).toBeNull()
    expect(container.querySelector('.projects-section-outer > .projects-backdrop-stage')).not.toBeNull()

    const swap = container.querySelector('.project-title-logo-swap:has(img.is-light-logo)') as HTMLElement
    expect(swap.querySelector('img.is-light-logo')?.getAttribute('src')).toMatch(/ss-lockup-dark\.svg$/)
    expect(swap.querySelector('img.is-dark-logo')?.getAttribute('src')).toMatch(/ss-lockup-white\.svg$/)
  })

  it('zooms the continuum out as hover moves from Open WebUI to Sun Systems to Hermes', () => {
    vi.useFakeTimers()
    try {
      const { container } = render(<ProjectsSection />)
      expect(continuum(container)).toBeNull()

      hover(container, 'openwebui-agentic-tooling')
      expect(continuum(container)).toHaveAttribute('data-scale-step', '0')

      hover(container, 'sun-systems')
      expect(continuum(container)).toHaveAttribute('data-scale-step', '2')

      hover(container, 'hermes-contributions')
      expect(continuum(container)).toHaveAttribute('data-scale-step', '3')
      expect(continuum(container)).toHaveClass('is-active')
    } finally {
      vi.useRealTimers()
    }
  })

  it('clears the continuum as soon as the section leaves the viewport', () => {
    vi.useFakeTimers()
    const callbacks: Array<(entries: Array<{ isIntersecting: boolean }>) => void> = []
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) {
          callbacks.push(callback)
        }
        observe() {}
        unobserve() {}
        disconnect() {}
        takeRecords() {
          return []
        }
      },
    )
    try {
      const { container } = render(<ProjectsSection />)
      hover(container, 'sun-systems')
      expect(continuum(container)).toHaveAttribute('data-scale-step', '2')

      act(() => {
        callbacks.forEach((callback) => callback([{ isIntersecting: false }]))
      })
      expect(continuum(container)).not.toHaveAttribute('data-scale-step')
      expect(continuum(container)).not.toHaveClass('is-active')
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('End poem and closing footer', () => {
  it('renders the five closing lines word by word when enabled', () => {
    const { container } = render(
      <BottomBounceEffect enableEndPoem>
        <main>page</main>
      </BottomBounceEffect>,
    )
    const poem = container.querySelector('.bottom-end-poem') as HTMLElement
    expect(screen.getByRole('region', { name: /Minecraft End Poem/i })).toBe(poem)
    const lines = [...poem.querySelectorAll('.bottom-end-line')]
    expect(lines).toHaveLength(5)
    expect(lines.map((line) => line.textContent?.replace(/\s+/g, ' ').trim())).toEqual(END_POEM_LINES.map((line) => line.text))
    const words = [...poem.querySelectorAll('.bottom-end-word')]
    expect(words).toHaveLength(END_POEM_LINES.reduce((n, line) => n + line.text.split(' ').length, 0))
    expect(words.map((word) => word.getAttribute('data-word-index'))).toEqual(words.map((_, i) => String(i)))
    expect(lines[4]).toHaveClass('is-wake')
    expect(container.querySelector('.bottom-end-poem button')).toBeNull()
  })

  it('renders an accessible closing footer with a return control', () => {
    const { container } = render(
      <BottomBounceEffect enableEndPoem>
        <main>page</main>
      </BottomBounceEffect>,
    )
    const mega = container.querySelector('.bottom-mega-footer') as HTMLElement
    expect(mega).not.toBeNull()
    expect(mega.className).toMatch(/is-(blue|yellow)/)
    expect(mega).toHaveTextContent('PETERYHS')
    expect(mega).toHaveTextContent('Peter Shao')
    expect(mega).toHaveTextContent('Thanks for reading.')
    expect(within(mega).getByRole('button', { name: /back to top/i })).toBeInTheDocument()
    const brand = mega.querySelector('.bottom-mega-footer-brand') as HTMLElement
    expect(brand).toHaveTextContent('PETERYHS.')
    expect(brand.querySelector('.bottom-mega-footer-dot')).toHaveTextContent('.')
  })

  it('leaves the poem out when disabled', () => {
    const { container } = render(
      <BottomBounceEffect>
        <main>page</main>
      </BottomBounceEffect>,
    )
    expect(container.querySelector('.bottom-end-poem')).toBeNull()
    expect(container.querySelector('.bottom-mega-footer')).toBeNull()
  })

  it('still tracks the endpoem secret', () => {
    expect(SECRETS.some((secret) => secret.id === 'endpoem')).toBe(true)
  })
})

describe('CameraGearDock', () => {
  it('uses native toggle buttons that report pressed state', () => {
    render(<CameraGearDock />)
    expect(screen.getAllByRole('button')).toHaveLength(4)
    const buttons = screen.getAllByRole('button').filter((button) => !button.matches('.gear-shutter'))
    expect(buttons).toHaveLength(3)
    buttons.forEach((button) => expect(button).toHaveAttribute('aria-pressed', 'false'))

    fireEvent.click(buttons[1])
    expect(buttons[1]).toHaveAttribute('aria-pressed', 'true')
    expect(buttons[0]).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(buttons[2])
    expect(buttons[1]).toHaveAttribute('aria-pressed', 'false')
    expect(buttons[2]).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(buttons[2])
    expect(buttons[2]).toHaveAttribute('aria-pressed', 'false')
  })
})

describe('CopyChip feedback', () => {
  beforeEach(() => {
    vi.mocked(writeClipboard).mockReset()
  })

  it('shows and announces the copied state on success', async () => {
    vi.mocked(writeClipboard).mockResolvedValue(true)
    const { container } = render(<CopyChip value="x" rest="Copy" done="Copied!" label="Copy it" />)
    const chip = screen.getByRole('button', { name: 'Copy it' })
    expect(chip).toHaveAttribute('data-flipped', 'false')

    fireEvent.click(chip)
    await waitFor(() => expect(chip).toHaveAttribute('data-flipped', 'true'))
    expect(container.querySelector('.swap-alt')).toHaveTextContent('Copied!')
    expect(screen.getByRole('status')).toHaveTextContent('Copied to clipboard')
  })

  it('shows and announces a failure instead of pretending it copied', async () => {
    vi.mocked(writeClipboard).mockResolvedValue(false)
    const { container } = render(<CopyChip value="x" rest="Copy" done="Copied!" label="Copy it" />)
    const chip = screen.getByRole('button', { name: 'Copy it' })

    fireEvent.click(chip)
    await waitFor(() => expect(chip).toHaveAttribute('data-flipped', 'true'))
    expect(container.querySelector('.swap-alt')).toHaveTextContent('Copy failed')
    expect(container.querySelector('.swap-alt')).not.toHaveTextContent('Copied!')
    expect(screen.getByRole('status')).toHaveTextContent('Copy failed')
    expect(screen.getByRole('status')).not.toHaveTextContent('Copied to clipboard')
  })

  it('does not flip a copy chip just because it has keyboard focus', () => {
    render(<CopyChip value="x" rest="Copy" done="Copied!" label="Copy it" />)
    const chip = screen.getByRole('button', { name: 'Copy it' })
    chip.focus()
    expect(chip).toHaveAttribute('data-flipped', 'false')
  })
})

describe('CommandPalette', () => {
  it('opens from the keyboard, filters, moves the active option, and restores focus on Escape', () => {
    render(
      <>
        <button type="button">outside</button>
        <CommandPalette onOpenTopic={() => {}} />
      </>,
    )
    const outside = screen.getByRole('button', { name: 'outside' })
    outside.focus()
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    const dialog = screen.getByRole('dialog', { name: 'Command palette' })
    const input = within(dialog).getByRole('combobox', { name: 'Search commands' })
    expect(input).toHaveFocus()
    expect(input).toHaveAttribute('placeholder', 'Search commands')

    const initial = within(dialog).getAllByRole('option').length
    fireEvent.change(input, { target: { value: 'github' } })
    const options = within(dialog).getAllByRole('option')
    expect(options.length).toBeGreaterThan(0)
    expect(options.length).toBeLessThan(initial)
    expect(options.some((option) => /github/i.test(option.textContent ?? ''))).toBe(true)
    const first = options[0]
    expect(input).toHaveAttribute('aria-activedescendant', first.id)

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(input).toHaveAttribute('aria-activedescendant', options[1].id)
    expect(options[1]).toHaveAttribute('aria-selected', 'true')

    fireEvent.keyDown(input, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(outside).toHaveFocus()
  })
})
