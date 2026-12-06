import { useEffect, useState } from 'react'

type CaseModule = typeof import('../components/CaseStudyPage')

let loaded: CaseModule | null = null
let pending: Promise<CaseModule> | null = null

/** The case-study chunk. Navigation waits for it, so the page is mounted synchronously for the view transition. */
export function loadCaseStudy(): Promise<CaseModule> {
  pending ??= import('../components/CaseStudyPage').then((module) => (loaded = module))
  return pending
}

export function preloadCaseStudy() {
  const run = () => void loadCaseStudy().catch(() => {})
  const idle = (window as { requestIdleCallback?: (callback: () => void) => number }).requestIdleCallback
  if (idle) idle.call(window, run)
  else window.setTimeout(run, 1500)
}

/** The loaded module, or null while it is still on its way (deep links to a case study). */
export function useCaseStudy(wanted: boolean): CaseModule | null {
  const [, rerender] = useState(0)
  useEffect(() => {
    if (wanted && !loaded) void loadCaseStudy().then(() => rerender((n) => n + 1)).catch(() => {})
  }, [wanted])
  return loaded
}
