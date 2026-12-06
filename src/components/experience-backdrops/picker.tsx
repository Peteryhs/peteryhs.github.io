import { useCallback, useState } from 'react'
import { BACKDROP_KINDS, type BackdropKind } from './types'

const OPTIONS: { kind: BackdropKind; label: string }[] = [
  { kind: 'none', label: 'None' },
  { kind: 'contour', label: '1 Contour map' },
  { kind: 'startrails', label: '2 Star trails' },
  { kind: 'quilt', label: '3 Job-queue quilt' },
  { kind: 'lighttrails', label: '4 Light trails' },
  { kind: 'develop', label: '5 Developing photo (stand-in image)' },
]

function readKind(): BackdropKind | null {
  if (typeof window === 'undefined') return null
  const value = new URLSearchParams(window.location.search).get('expbg')
  return (BACKDROP_KINDS as readonly string[]).includes(value ?? '') ? (value as BackdropKind) : null
}

/** `null` when `?expbg=` is absent, so the section renders as it does in production. */
export function useExperienceBackdropKind() {
  const [kind, setKind] = useState<BackdropKind | null>(readKind)

  const update = useCallback((next: BackdropKind) => {
    setKind(next)
    const url = new URL(window.location.href)
    url.searchParams.set('expbg', next)
    window.history.replaceState(window.history.state, '', url)
  }, [])

  return [kind, update] as const
}

export function ExperienceBackdropPicker({
  kind,
  onChange,
}: {
  kind: BackdropKind
  onChange: (next: BackdropKind) => void
}) {
  return (
    <fieldset className="experience-backdrop-picker">
      <legend>Experience backdrop (demo)</legend>
      {OPTIONS.map((option) => (
        <label key={option.kind}>
          <input
            type="radio"
            name="experience-backdrop"
            value={option.kind}
            checked={kind === option.kind}
            onChange={() => onChange(option.kind)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  )
}
