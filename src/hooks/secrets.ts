import { useSyncExternalStore } from 'react'

/**
 * The small hidden details scattered around the page. Finding one is remembered
 * in localStorage, and the footer quietly keeps count. Nothing announces a find:
 * the count is there for whoever scrolls to the end and wonders what they missed.
 */
export const SECRETS = [
  { id: 'highfive', name: 'High-fived Peter', where: 'Intro' },
  { id: 'flappy', name: 'Flew through the weather', where: 'About' },
  { id: 'streak', name: 'Lit the streak', where: 'About' },
  { id: 'derez', name: 'De-rezzed Peter', where: 'About' },
  { id: 'crossref', name: 'Traced a tool', where: 'Experience' },
  { id: 'shutter', name: 'Took a photo', where: 'Hobbies' },
  { id: 'miner', name: 'Mined a block', where: 'Hobbies' },
  { id: 'diamonds', name: 'Diamonds!', where: 'Hobbies' },
  { id: 'honk', name: 'Got honked at', where: 'Footer' },
  { id: 'heist', name: 'Lost your cursor to a goose', where: 'Footer' },
  { id: 'bounce', name: 'Pulled past the end', where: 'The very bottom' },
  { id: 'palette', name: 'Found the palette', where: 'Anywhere' },
  { id: 'summit', name: 'Planted a flag', where: 'Experience' },
  { id: 'levelup', name: 'Levelled up', where: 'Contact' },
  { id: 'endpoem', name: 'Woke up from the dream', where: 'Past the very bottom' },
] as const

export type SecretId = (typeof SECRETS)[number]['id']

// Flappy, the summit and the cursor heist need a wide screen or a mouse, so the
// crown leaves those out and a phone can still earn it.
const DESKTOP_ONLY = 3

/** Finding details dresses up the footer goose: a scarf, then a crown, then royal manners. */
export const SCARF_AT = 6
export const CROWN_AT = SECRETS.length - DESKTOP_ONLY

export const gooseReward = (found: number) => ({
  scarf: found >= SCARF_AT,
  crown: found >= CROWN_AT,
  complete: found >= SECRETS.length,
})

interface SecretsState {
  found: ReadonlySet<SecretId>
}

const KEY = 'peter-site-secrets-v1'

function load(): Set<SecretId> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) || '[]')
    const valid = new Set<string>(SECRETS.map((s) => s.id))
    return new Set(Array.isArray(raw) ? (raw.filter((id) => valid.has(id)) as SecretId[]) : [])
  } catch {
    return new Set()
  }
}

let state: SecretsState = { found: typeof window === 'undefined' ? new Set() : load() }
const listeners = new Set<() => void>()

function commit(next: SecretsState) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify([...next.found]))
  } catch {
    // Storage is unavailable; keep the count for this visit only.
  }
  listeners.forEach((listener) => listener())
}

export function discover(id: SecretId) {
  if (state.found.has(id)) return
  commit({ found: new Set(state.found).add(id) })
}

export function hasFound(id: SecretId): boolean {
  return state.found.has(id)
}

export function resetSecrets() {
  commit({ found: new Set() })
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSecrets(): SecretsState {
  return useSyncExternalStore(subscribe, () => state, () => state)
}
