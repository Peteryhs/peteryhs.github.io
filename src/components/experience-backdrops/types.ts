import type { ExperienceId } from '../ExperienceSection'
import type { RGB } from '../themeColors'

export type { RGB }

export interface BackdropAnchor {
  id: ExperienceId
  y: number
  h: number
  active: boolean
  pointed: boolean
  months: number | null
  upcoming: boolean
}

export interface BackdropFrame {
  ctx: CanvasRenderingContext2D
  w: number
  h: number
  t: number
  dt: number
  dark: boolean
  colors: { ink: RGB; paper: RGB; muted: RGB; accent: RGB }
  contentRight: number
  anchors: BackdropAnchor[]
  pointer: { x: number; y: number } | null
  pressed: boolean
  storyId: string | null
  storyIndex: number
  still: boolean
}

export interface BackdropRenderer {
  draw(frame: BackdropFrame): void
  dispose?(): void
}

/** `requestRedraw` lets a renderer ask for another frame when it is not looping (reduced motion). */
export type BackdropFactory = (requestRedraw?: () => void) => BackdropRenderer

export const BACKDROP_KINDS = ['contour', 'startrails', 'quilt', 'lighttrails', 'develop', 'none'] as const
export type BackdropKind = (typeof BACKDROP_KINDS)[number]

export interface BackdropItem {
  id: ExperienceId
  upcoming: boolean
  months: number | null
}
