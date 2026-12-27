import { useEffect, type RefObject } from 'react'

/** Marks an element `data-offscreen` while it is out of view, which pauses its looping CSS animations. */
export function useOffscreenPause(ref: RefObject<Element | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver((entries) => {
      el.toggleAttribute('data-offscreen', !entries[entries.length - 1].isIntersecting)
    }, { rootMargin: '80px' })
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
}
