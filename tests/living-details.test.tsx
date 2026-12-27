import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CameraGearDock } from '../src/components/CameraGearDock'
import { EndLandscape } from '../src/components/EndLandscape'
import { FooterGoose } from '../src/components/FooterGoose'
import { SecretsTracker } from '../src/components/SecretsTracker'
import { photos } from '../src/content/photos'
import { isCursorStolen } from '../src/hooks/cursorHeist'
import { peterState } from '../src/hooks/peterClock'
import { CROWN_AT, discover, hasFound, resetSecrets, SCARF_AT, SECRETS } from '../src/hooks/secrets'
import { parseWeather } from '../src/hooks/waterlooWeather'

vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })))

beforeEach(() => {
  vi.useFakeTimers()
  act(() => resetSecrets())
})

afterEach(() => {
  vi.useRealTimers()
  document.documentElement.classList.remove('mc-on')
})

describe('Waterloo weather', () => {
  it('reads Open-Meteo codes and treats snow on the ground as snowy', () => {
    expect(parseWeather({ weather_code: 73, temperature_2m: -4.4 })).toMatchObject({ mood: 'snow', tempC: -4, snowy: true })
    expect(parseWeather({ weather_code: 0, temperature_2m: -6, snow_depth: 0.11 })).toMatchObject({ mood: 'clear', snowy: true })
    expect(parseWeather({ weather_code: 61, temperature_2m: 9, snow_depth: 0 })).toMatchObject({ mood: 'rain', snowy: false })
    expect(parseWeather({ weather_code: 1, temperature_2m: -0.3 })?.label).toBe('Waterloo · 0°C · Partly Cloudy')
    expect(parseWeather(undefined)).toBeNull()
  })
})

describe('Cabin light', () => {
  it('follows the same hours as the contact clock', () => {
    expect([0, 6, 7, 22, 23].map(peterState)).toEqual(['asleep', 'asleep', 'awake', 'awake', 'late'])
  })

  it.each([
    ['2026-01-15T17:00:00Z', 'awake', 0],
    ['2026-01-16T04:30:00Z', 'late', 1],
    ['2026-01-16T08:00:00Z', 'asleep', 0],
  ])('at %s the cabin is %s', (now, state, out) => {
    vi.setSystemTime(new Date(now))
    const { container } = render(<EndLandscape />)
    expect(container.querySelector('.end-cabin')).toHaveAttribute('data-peter', state)
    expect(container.querySelectorAll('.end-window.is-out')).toHaveLength(out)
  })
})

describe('Footer goose', () => {
  const honk = () => {
    fireEvent.click(screen.getByRole('button'))
    act(() => {
      vi.advanceTimersByTime(720)
    })
  }

  it('takes the cursor on the third honk and gives it back when caught', () => {
    document.documentElement.classList.add('mc-on')
    render(<FooterGoose />)
    honk()
    honk()
    expect(isCursorStolen()).toBe(false)
    honk()
    expect(isCursorStolen()).toBe(true)
    expect(hasFound('heist')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: /has your cursor/ }))
    expect(isCursorStolen()).toBe(false)
  })

  it('gives the cursor back by itself, and when the footer goes away', () => {
    document.documentElement.classList.add('mc-on')
    const { unmount } = render(<FooterGoose />)
    honk()
    honk()
    honk()
    act(() => {
      vi.advanceTimersByTime(6000)
    })
    expect(isCursorStolen()).toBe(false)
    honk()
    honk()
    honk()
    expect(isCursorStolen()).toBe(true)
    unmount()
    expect(isCursorStolen()).toBe(false)
  })

  it('leaves the system cursor alone when there is no custom dot', () => {
    render(<FooterGoose />)
    honk()
    honk()
    honk()
    expect(isCursorStolen()).toBe(false)
    expect(hasFound('heist')).toBe(false)
  })

  it('earns a scarf, then a crown without the desktop-only details', () => {
    const { container } = render(
      <>
        <FooterGoose />
        <SecretsTracker />
      </>,
    )
    expect(container.querySelector('.goose-scarf, .goose-crown')).toBeNull()
    act(() => SECRETS.slice(0, SCARF_AT).forEach((secret) => discover(secret.id)))
    expect(container.querySelector('.goose-scarf')).not.toBeNull()
    expect(container.querySelector('.goose-crown')).toBeNull()
    const phone = SECRETS.filter((secret) => !['flappy', 'summit', 'heist'].includes(secret.id))
    expect(phone).toHaveLength(CROWN_AT)
    act(() => phone.forEach((secret) => discover(secret.id)))
    expect(container.querySelector('.goose-crown')).not.toBeNull()
    expect(container.querySelector('.secrets-chip')).toHaveAttribute('data-complete', 'false')
    act(() => SECRETS.forEach((secret) => discover(secret.id)))
    expect(container.querySelector('.secrets-chip')).toHaveAttribute('data-complete', 'true')
    fireEvent.click(screen.getByRole('button', { name: /hidden details found/ }))
    expect(screen.getByText(/All hail the goose/)).toBeInTheDocument()
  })
})

describe('Working camera', () => {
  it('prints photos in turn, keeps three, and puts one away on click', () => {
    const { container } = render(<CameraGearDock />)
    const shutter = screen.getByRole('button', { name: /Click to take a photo/ })
    fireEvent.click(shutter)
    expect(container.querySelectorAll('.polaroid')).toHaveLength(1)
    expect(hasFound('shutter')).toBe(true)
    for (let i = 0; i < 3; i++) fireEvent.click(shutter)
    const live = () => screen.getAllByRole('button', { name: /^Photo: / })
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    const titles = live().map((print) => print.textContent)
    photos.forEach((photo) => expect(titles).toContain(photo.title))
    const before = live().length
    fireEvent.click(live()[before - 1], { detail: 0 })
    expect(shutter).toHaveFocus()
  })
})
