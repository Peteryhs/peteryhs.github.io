import type { ExperienceId } from '../ExperienceSection'

export interface BackdropState {
  activeId: ExperienceId | null
  hoveredId: ExperienceId | null
}

/** Role state the map reads without re-rendering React: the host subscribes and updates CSS. */
export interface BackdropStore {
  get(): BackdropState
  set(next: BackdropState): void
  subscribe(listener: () => void): () => void
}

export function createBackdropStore(): BackdropStore {
  let state: BackdropState = { activeId: null, hoveredId: null }
  const listeners = new Set<() => void>()
  return {
    get: () => state,
    set(next) {
      if (next.activeId === state.activeId && next.hoveredId === state.hoveredId) return
      state = next
      listeners.forEach((listener) => listener())
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
