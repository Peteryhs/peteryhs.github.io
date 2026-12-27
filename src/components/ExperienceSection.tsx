import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react'
import { BlurFade } from './BlurFade'
import { CategoryIcon, type IconKind } from './CategoryIcon'
import { CompassRose } from './CompassRose'
import { resumeUrl } from '../content/site'
import { discover } from '../hooks/secrets'
import { HeadingGrowth } from './HeadingGrowth'
import { ExperienceBackdrop } from './experience-backdrops/ExperienceBackdrop'
import { createBackdropStore } from './experience-backdrops/store'

export type ExperienceId = 'next' | 'watcloud' | 'hacktheridge'

interface ExperiencePhoto {
  caption: string
  src?: string
  alt?: string
}

interface ExperienceHighlight {
  id: string
  title: string
  teaser: string
  problem: string
  fix: string
  bullet: string
  result: { value: string; label: string }
  photo: ExperiencePhoto
}

export interface ExperienceItem {
  id: ExperienceId
  nodeLabel: string
  org: string
  role: string
  period: string
  location: string
  summary: string
  focus?: string
  highlights?: ExperienceHighlight[]
  photo?: ExperiencePhoto
  tags?: string[]
  /** Phrases in the copy each tag points at, when the tag's own name never appears. */
  tagTerms?: Record<string, string[]>
  /** YYYY-MM; `end` is left off while the role is current. */
  start?: string
  end?: string
  status?: 'current' | 'upcoming' | 'past'
}

const EXPERIENCE_ICON: Record<ExperienceId, IconKind> = {
  next: 'engineering',
  watcloud: 'infrastructure',
  hacktheridge: 'hackathon',
}

// To add a photo, put an optimized image in public/experience/ and set `src` (e.g.
// '/experience/watcloud-cluster.webp') and `alt` on the story's `photo`.
export const experienceItems: ExperienceItem[] = [
  {
    id: 'next',
    nodeLabel: 'Next',
    org: 'Seeking Co-op',
    role: 'Software & Infrastructure Engineering',
    period: 'Upcoming',
    location: 'Waterloo / Remote',
    summary:
      'Looking for my next engineering co-op term building distributed systems, cloud infrastructure, or applied ML.',
    focus: 'distributed systems, cloud infra, applied ML',
    photo: { caption: 'your team here?' },
    status: 'upcoming',
  },
  {
    id: 'watcloud',
    nodeLabel: 'Now',
    org: 'WATonomous',
    role: 'Infrastructure Engineer · WATcloud',
    period: 'Sep 2026 – Present',
    location: 'Waterloo, ON',
    summary:
      'Operate production Slurm, Kubernetes, and Proxmox infrastructure serving 22 teams, labs, and course groups.',
    highlights: [
      {
        id: 'ci-reliability',
        title: 'CI reliability',
        teaser: 'Terraform CI kept deadlocking',
        problem: 'Interrupted Terraform runs left Azure Blob state locks behind, blocking subsequent runs.',
        fix: 'I matched GitHub Actions logs with Slurm logs, traced the interruptions to runner preemption, and merged a time-limit fix.',
        bullet:
          'Root-caused recurring Terraform CI deadlocks by correlating GitHub Actions and Slurm logs, isolating mid-apply runner preemptions that stranded Azure Blob state locks.',
        result: { value: 'Resolved', label: 'recurring CI deadlocks' },
        photo: { caption: 'the cluster' },
      },
      {
        id: 'on-call-monitoring',
        title: 'On-call & monitoring',
        teaser: 'Prometheus alerts across vCluster + network',
        problem: 'Noisy alerts and fragile onboarding.',
        fix: 'I triaged Prometheus alerts and consolidated the onboarding configuration.',
        bullet:
          'Triaged on-call Prometheus alerts across vCluster and network targets, and hardened onboarding workflows with single-sourced configs and Sentry monitoring.',
        result: { value: 'Sentry', label: 'monitoring added' },
        photo: { caption: 'on-call night' },
      },
      {
        id: 'storage-governance',
        title: 'Storage governance',
        teaser: '60+ TB of shared cluster storage',
        problem: 'Shared storage had no per-project limits.',
        fix: 'Designed an XFS project-quota overhaul backed by Slurm usage audits and Ansible provisioning.',
        bullet:
          'Designed an XFS project-quota overhaul to govern 60+ TB of shared cluster storage, backed by Slurm usage audits and Ansible provisioning.',
        result: { value: '60+ TB', label: 'governed' },
        photo: { caption: 'quota day' },
      },
    ],
    tags: ['Slurm', 'Kubernetes', 'Proxmox', 'Terraform', 'Ansible', 'Prometheus'],
    start: '2026-09',
    status: 'current',
  },
  {
    id: 'hacktheridge',
    nodeLabel: 'HTR',
    org: 'Hack the Ridge',
    role: 'Director of Web Development & Brand Design',
    period: 'Sep 2024 – Jun 2026',
    location: 'Oakville, ON',
    summary: 'Led software development and brand design for a hackathon serving 150+ participants.',
    highlights: [
      {
        id: 'event-web-stack',
        title: 'Event web stack',
        teaser: 'One home for the site, mail and domains',
        problem: 'The event needed a site, mail and domains it owned.',
        fix: 'Architected the landing page, backend SMTP mail, and DNS/domain infrastructure.',
        bullet:
          'Architected the event web stack: landing page, backend SMTP mail, and DNS/domain infrastructure.',
        result: { value: '1 stack', label: 'site, mail, DNS' },
        photo: {
          caption: 'website',
          src: '/experience/htr-site.png',
          alt: 'Hack the Ridge 2025 event website landing page',
        },
      },
      {
        id: 'brand-growth',
        title: 'Brand & growth',
        teaser: 'A sharper platform and visual identity',
        problem: 'Dated platform and visual identity.',
        fix: 'Modernized the web platform and brand.',
        bullet:
          'Contributed to 2× registration growth by modernizing the web platform and visual identity.',
        result: { value: '2×', label: 'registrations' },
        photo: {
          caption: 'judging',
          src: '/experience/htr-team.jpg',
          alt: 'Hack the Ridge project judging around a table with laptops',
        },
      },
    ],
    photo: {
      caption: 'workshops',
      src: '/experience/htr-group.jpg',
      alt: 'Hack the Ridge workshop group photo on stage',
    },
    tags: ['Web Development', 'Brand Design', 'SMTP', 'DNS'],
    tagTerms: {
      'Web Development': ['software development', 'web stack', 'web platform'],
      'Brand Design': ['brand design', 'visual identity'],
    },
    start: '2024-09',
    end: '2026-06',
    status: 'past',
  },
]

/** How long a role has run, for the intro timeline badge: "2 mo", "1y 9m". */
function tenure(item: ExperienceItem): string | null {
  if (!item.start) return item.status === 'upcoming' ? 'open' : null
  const [sy, sm] = item.start.split('-').map(Number)
  const now = new Date()
  const [ey, em] = item.end
    ? item.end.split('-').map(Number)
    : [now.getFullYear(), now.getMonth() + 1]
  const months = (ey - sy) * 12 + (em - sm)
  if (months < 1) return 'new'
  const years = Math.floor(months / 12)
  return years > 0 ? `${years}y ${months % 12}m` : `${months} mo`
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Wraps every phrase a tag points at, so hovering the tag can light them up. */
function withTerms(text: string, item: ExperienceItem, activeTag: string | null) {
  const lookup = new Map<string, string>()
  for (const tag of item.tags ?? []) {
    for (const term of item.tagTerms?.[tag] ?? [tag]) lookup.set(term.toLowerCase(), tag)
  }
  if (lookup.size === 0) return text
  const pattern = new RegExp(
    `(${[...lookup.keys()]
      .sort((a, b) => b.length - a.length)
      .map(escapeRegExp)
      .join('|')})`,
    'gi',
  )
  return text.split(pattern).map((part, i) => {
    const tag = lookup.get(part.toLowerCase())
    if (!tag) return part
    return (
      <span key={i} className={`exp-term ${tag === activeTag ? 'is-lit' : ''}`}>
        {part}
      </span>
    )
  })
}

function useExperienceTags() {
  const [hovered, setHovered] = useState<string | null>(null)
  const [pinned, setPinned] = useState<string | null>(null)
  const active = hovered ?? pinned

  // A pointer just passing over the tags should not count as finding anything.
  useEffect(() => {
    if (!hovered) return
    const timer = window.setTimeout(() => discover('crossref'), 450)
    return () => window.clearTimeout(timer)
  }, [hovered])

  return { active, pinned, setHovered, setPinned }
}

type ExperienceTagState = ReturnType<typeof useExperienceTags>

function ExperienceTags({
  item,
  state,
  interactive = false,
}: {
  item: ExperienceItem
  state?: ExperienceTagState
  interactive?: boolean
}) {
  if (!item.tags?.length) return null

  return (
    <div className="exp-tags" role="group" aria-label="Skills and areas">
      {item.tags.map((tag) =>
        !interactive || !state ? (
          <span key={tag} className="exp-tag">
            {tag}
          </span>
        ) : (
          <button
            key={tag}
            type="button"
            className={`exp-tag ${tag === state.active ? 'is-active' : ''}`}
            aria-pressed={tag === state.pinned}
            aria-label={`${tag}: highlight where it comes up`}
            onMouseEnter={() => state.setHovered(tag)}
            onMouseLeave={() => state.setHovered(null)}
            onFocus={() => state.setHovered(tag)}
            onBlur={() => state.setHovered(null)}
            onClick={(event) => {
              event.stopPropagation()
              state.setPinned((current) => (current === tag ? null : tag))
              discover('crossref')
            }}
          >
            {tag}
          </button>
        ),
      )}
    </div>
  )
}

function ExperienceCard({
  children,
  className = '',
  onMouseEnter,
  onMouseLeave,
  onMouseMove,
  onClick,
  innerRef,
  dataExpId,
}: {
  children: ReactNode
  className?: string
  onMouseEnter?: (event: MouseEvent<HTMLElement>) => void
  onMouseLeave?: (event: MouseEvent<HTMLElement>) => void
  onMouseMove?: (event: MouseEvent<HTMLElement>) => void
  onClick?: () => void
  innerRef?: Ref<HTMLElement>
  dataExpId?: string
}) {
  const handleMouseMove = (event: MouseEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    event.currentTarget.style.setProperty('--mouse-x', `${event.clientX - rect.left}px`)
    event.currentTarget.style.setProperty('--mouse-y', `${event.clientY - rect.top}px`)
    onMouseMove?.(event)
  }

  return (
    <article
      ref={innerRef}
      data-exp-id={dataExpId}
      className={`bento-card ${className}`}
      onMouseMove={handleMouseMove}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={onClick}
    >
      <div className="bento-card-spotlight" aria-hidden="true" />
      <div className="bento-card-content">{children}</div>
    </article>
  )
}

function ExperienceHeader({ item }: { item: ExperienceItem }) {
  return (
    <div className="exp-card-header">
      <div className="exp-card-titles">
        <h3 className="truenorth-card-title exp-card-org">
          <CategoryIcon kind={EXPERIENCE_ICON[item.id]} className="category-icon-heading" />
          {item.org}
        </h3>
        <p className="exp-card-role">{item.role}</p>
      </div>
      <div className="exp-card-meta">
        <span className="exp-card-period">{item.period}</span>
        <span className="exp-card-location">{item.location}</span>
      </div>
    </div>
  )
}

interface PolaroidSheet {
  id: string
  src: string
  photo: ExperiencePhoto
  title?: string
}

function photoSheets(item: ExperienceItem): PolaroidSheet[] {
  const sheets: PolaroidSheet[] = []
  if (item.highlights?.length) {
    for (const highlight of item.highlights) {
      if (highlight.photo.src) {
        sheets.push({
          id: highlight.id,
          src: highlight.photo.src,
          photo: highlight.photo,
          title: highlight.title,
        })
      }
    }
  }
  if (item.photo?.src) {
    sheets.push({ id: `${item.id}-photo`, src: item.photo.src, photo: item.photo })
  }
  return sheets
}

const STACK_HEIGHT = [180, 285, 390]

function PhotoLightbox({ sheet, onClose }: { sheet: PolaroidSheet; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const html = document.documentElement
    const prev = html.style.overflow
    html.style.overflow = 'hidden'
    closeRef.current?.focus({ preventScroll: true })
    return () => {
      html.style.overflow = prev
    }
  }, [])

  return createPortal(
    <div
      className="cs-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={sheet.photo.alt ?? sheet.photo.caption}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          onClose()
        }
      }}
    >
      <button ref={closeRef} type="button" className="cs-lightbox-close" onClick={onClose} aria-label="Close image">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
      <div className="cs-lightbox-scroll" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <img
          src={sheet.src}
          alt={sheet.photo.alt ?? sheet.photo.caption}
          className="cs-lightbox-img"
        />
      </div>
      {sheet.photo.caption && <p className="cs-lightbox-caption">{sheet.photo.caption}</p>}
    </div>,
    document.body,
  )
}

function PolaroidStack({
  item,
  sheets,
  activeId,
  onSelect,
}: {
  item: ExperienceItem
  sheets: PolaroidSheet[]
  activeId: string | null
  onSelect: (id: string) => void
}) {
  const shouldReduceMotion = useReducedMotion()
  const [lightboxSheet, setLightboxSheet] = useState<PolaroidSheet | null>(null)
  const count = sheets.length
  if (!count) return null

  const stackHeight = STACK_HEIGHT[Math.min(count, STACK_HEIGHT.length) - 1]
  const activeIndex = Math.max(
    0,
    sheets.findIndex((sheet) => sheet.id === activeId),
  )
  const backIndices = sheets.map((_, i) => i).filter((i) => i !== activeIndex)
  const slotTop = (slot: number) => `${slot * 105}px`

  return (
    <>
      <motion.div
        className={`experience-polaroid-stack ${count < 3 ? 'is-compact' : ''}`}
        style={{ '--sheets': count, '--stack-height': `${stackHeight}px` } as CSSProperties}
        data-sheets={count}
        initial="rest"
        animate="rest"
        whileHover={shouldReduceMotion ? 'rest' : 'hover'}
        aria-label={`${item.org} photo collection`}
        variants={riseVariants}
      >
        {sheets.map((sheet, index) => {
          const isActive = index === activeIndex
          const slot = isActive ? count - 1 : backIndices.indexOf(index)
          const shifted = !isActive && slot % 2 === 1
          const rotation = isActive ? -2 : shifted ? 3 : -6
          const custom = {
            top: slotTop(slot),
            x: shifted ? 10 : -6,
            hoverX: shifted ? 15 : -10,
            rotation,
            hoverRotation: rotation + (isActive ? 0 : shifted ? 1 : -1),
          }
          const frame = (
            <div className="experience-photo-frame">
              <img
                src={sheet.src}
                alt={sheet.photo.alt ?? sheet.photo.caption}
                loading="lazy"
                decoding="async"
                draggable={false}
              />
            </div>
          )

          return (
            <motion.figure
              key={sheet.id}
              className={`experience-polaroid ${isActive ? 'is-active' : ''} ${item.status === 'upcoming' ? 'is-upcoming' : ''}`}
              custom={custom}
              variants={{
                rest: (c: typeof custom) => ({ top: c.top, x: c.x, rotate: c.rotation }),
                hover: (c: typeof custom) => ({ top: c.top, x: c.hoverX, rotate: c.hoverRotation }),
              }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 260, damping: 24, mass: 0.72 }
              }
              style={{ zIndex: slot + 1 }}
              data-active={isActive}
              data-slot={slot}
            >
              <button
                type="button"
                className="experience-polaroid-button"
                aria-label={
                  isActive
                    ? `View photo: ${sheet.photo.caption}`
                    : sheet.title
                      ? `Show story: ${sheet.title}`
                      : `Show photo: ${sheet.photo.caption}`
                }
                onClick={() => (isActive ? setLightboxSheet(sheet) : onSelect(sheet.id))}
              >
                {frame}
              </button>
              <figcaption>{sheet.photo.caption}</figcaption>
            </motion.figure>
          )
        })}
      </motion.div>
      {lightboxSheet && <PhotoLightbox sheet={lightboxSheet} onClose={() => setLightboxSheet(null)} />}
    </>
  )
}

const MORPH_SPRING = { type: 'spring', stiffness: 240, damping: 30, mass: 0.85 } as const

const contentVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { duration: 0.18, delayChildren: 0.14, staggerChildren: 0.06 },
  },
  exit: { opacity: 0, transition: { duration: 0.14 } },
}

const riseVariants = {
  hidden: { opacity: 0, y: 12, filter: 'blur(3px)' },
  show: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { type: 'spring', stiffness: 320, damping: 28 },
  },
  exit: { opacity: 0, y: -6, transition: { duration: 0.12 } },
} as const

function useMeasuredHeight<T extends HTMLElement>() {
  const ref = useRef<T | null>(null)
  const [height, setHeight] = useState<number | null>(null)

  useEffect(() => {
    const element = ref.current
    const shell = element?.parentElement
    if (!element || !shell || typeof ResizeObserver === 'undefined') return
    // The animated height includes the card border. The inner measurement
    // can also be fractional when a role wraps onto another line.
    const observer = new ResizeObserver(([entry]) => {
      const border = shell.offsetHeight - shell.clientHeight
      setHeight(Math.ceil(entry.contentRect.height + border))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return [ref, height] as const
}

function ExperienceRoleCard({
  item,
  expanded,
  onExpand,
}: {
  item: ExperienceItem
  expanded: boolean
  onExpand: () => void
}) {
  const shouldReduceMotion = useReducedMotion()
  const accordionId = useId()
  const highlights = item.highlights ?? []
  const firstHighlightId = highlights[0]?.id ?? null
  const [openHighlightId, setOpenHighlightId] = useState<string | null>(firstHighlightId)
  const [measureRef, measuredHeight] = useMeasuredHeight<HTMLDivElement>()
  const tagState = useExperienceTags()
  const sheets = photoSheets(item)
  const [lastSheetId, setLastSheetId] = useState<string | null>(null)
  const activeSheetId =
    lastSheetId ?? sheets.find((sheet) => sheet.id === openHighlightId)?.id ?? sheets[0]?.id ?? null
  const openHighlight = (id: string) => {
    if (highlights.some((highlight) => highlight.id === id)) setOpenHighlightId(id)
    if (sheets.some((sheet) => sheet.id === id)) setLastSheetId(id)
  }

  // Re-expanding starts on the first story (its photo is the one the compact card peeks at).
  // Reset during render on expand, never on collapse: re-rendering exiting content strands it.
  const [wasExpanded, setWasExpanded] = useState(expanded)
  if (expanded !== wasExpanded) {
    setWasExpanded(expanded)
    if (expanded) {
      setOpenHighlightId(firstHighlightId)
      setLastSheetId(null)
    }
  }

  const still = shouldReduceMotion
  const sharedId = (part: string) => (still ? undefined : `exp-${part}-${item.id}`)
  const morph = still ? { duration: 0 } : MORPH_SPRING
  const previewSheets = sheets.slice(0, 3)

  return (
    <motion.div
      className="experience-role-morph"
      initial={false}
      animate={{ height: measuredHeight ?? 'auto' }}
      transition={morph}
    >
      <ExperienceCard
        className={`experience-role-shell ${expanded ? 'is-expanded' : 'is-collapsed'} ${item.status === 'upcoming' ? 'exp-card-upcoming' : ''}`}
        dataExpId={item.id}
      >
        <div ref={measureRef} className="experience-role-measure">
          <LayoutGroup id={`exp-card-${item.id}`}>
            {/* Swap instantly: shared layoutIds carry the org and dates across, and the
                height spring morphs the card. Exit animations here could strand old content. */}
            {expanded ? (
              <motion.div
                key="expanded"
                className="experience-role-card"
                variants={shouldReduceMotion ? undefined : contentVariants}
                initial="hidden"
                animate="show"
              >
                <div className={`experience-card-layout ${sheets.length ? '' : 'has-no-photos'}`}>
                  <div className="experience-card-copy">
                    <div className="exp-card-header">
                      <div className="exp-card-titles">
                        <h3 className="truenorth-card-title exp-card-org">
                          <motion.span
                            layout="position"
                            layoutId={sharedId('org')}
                            transition={morph}
                            className="experience-morph-org"
                          >
                            <CategoryIcon
                              kind={EXPERIENCE_ICON[item.id]}
                              className="category-icon-heading"
                            />
                            {item.org}
                          </motion.span>
                        </h3>
                        <motion.p className="exp-card-role" variants={riseVariants}>
                          {item.role}
                        </motion.p>
                      </div>
                      <div className="exp-card-meta">
                        <motion.span
                          layout="position"
                          layoutId={sharedId('period')}
                          transition={morph}
                          className="exp-card-period"
                        >
                          {item.period}
                        </motion.span>
                        <motion.span className="exp-card-location" variants={riseVariants}>
                          {item.location}
                        </motion.span>
                      </div>
                    </div>

                    <motion.p
                      className="truenorth-card-body exp-card-summary"
                      variants={riseVariants}
                    >
                      {withTerms(item.summary, item, tagState.active)}
                    </motion.p>

                    {highlights.length > 0 && (
                      <div className="experience-highlights">
                        {highlights.map((highlight) => {
                          const isOpen = highlight.id === openHighlightId
                          const triggerId = `${accordionId}-${highlight.id}-trigger`
                          const panelId = `${accordionId}-${highlight.id}-panel`

                          return (
                            <motion.div
                              key={highlight.id}
                              variants={riseVariants}
                              className={`experience-highlight ${isOpen ? 'is-open' : ''}`}
                            >
                              <h4>
                                <button
                                  id={triggerId}
                                  type="button"
                                  className="experience-highlight-trigger"
                                  aria-expanded={isOpen}
                                  aria-controls={panelId}
                                  onClick={() => openHighlight(highlight.id)}
                                >
                                  <span className="experience-highlight-heading">
                                    <span className="experience-highlight-title">
                                      {highlight.title}
                                    </span>
                                    {!isOpen && (
                                      <span className="experience-highlight-teaser">
                                        {highlight.teaser}
                                      </span>
                                    )}
                                  </span>
                                  <svg
                                    className="experience-highlight-chevron"
                                    viewBox="0 0 20 20"
                                    fill="none"
                                    aria-hidden="true"
                                  >
                                    <path d="m5 7.5 5 5 5-5" />
                                  </svg>
                                </button>
                              </h4>
                              <AnimatePresence initial={false}>
                                {isOpen && (
                                  <motion.div
                                    id={panelId}
                                    role="region"
                                    aria-labelledby={triggerId}
                                    className="experience-highlight-panel"
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: 'auto', opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    transition={
                                      shouldReduceMotion
                                        ? { duration: 0 }
                                        : {
                                            height: { duration: 0.28, ease: [0.16, 1, 0.3, 1] },
                                            opacity: { duration: 0.2 },
                                          }
                                    }
                                  >
                                    <div className="experience-highlight-detail">
                                      <p className="experience-detail-line">
                                        <span className="experience-detail-label">Problem</span>
                                        <span>
                                          {withTerms(highlight.problem, item, tagState.active)}
                                        </span>
                                      </p>
                                      <p className="experience-detail-line">
                                        <span className="experience-detail-label">Fix</span>
                                        <span>
                                          {withTerms(highlight.fix, item, tagState.active)}
                                        </span>
                                      </p>
                                      <p className="experience-detail-line">
                                        <span className="experience-detail-label">Result</span>
                                        <span>
                                          <strong className="experience-result-value">
                                            {highlight.result.value}
                                          </strong>{' '}
                                          {highlight.result.label}
                                        </span>
                                      </p>
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </motion.div>
                          )
                        })}
                      </div>
                    )}
                    <motion.div className="experience-tags-rise" variants={riseVariants}>
                      <ExperienceTags item={item} state={tagState} interactive />
                    </motion.div>
                  </div>

                  <PolaroidStack
                    item={item}
                    sheets={sheets}
                    activeId={activeSheetId}
                    onSelect={openHighlight}
                  />
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="collapsed"
                className="experience-role-card is-collapsed"
                initial={shouldReduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.2, delay: 0.08 } }}
              >
                <button
                  type="button"
                  className={`experience-collapsed-toggle ${previewSheets.length ? 'has-photo' : ''}`}
                  aria-label={`Expand ${item.org}`}
                  aria-expanded={false}
                  aria-controls={`experience-panel-${item.id}`}
                  onClick={onExpand}
                >
                  <span className="experience-collapsed-copy">
                    <motion.span
                      layout="position"
                      layoutId={sharedId('org')}
                      transition={morph}
                      className="experience-collapsed-org"
                    >
                      <CategoryIcon
                        kind={EXPERIENCE_ICON[item.id]}
                        className="category-icon-heading"
                      />
                      {item.org}
                    </motion.span>
                    <span className="experience-collapsed-role">{item.role}</span>
                    <motion.span
                      layout="position"
                      layoutId={sharedId('period')}
                      transition={morph}
                      className="experience-collapsed-period"
                    >
                      {item.period}
                    </motion.span>
                  </span>
                  {previewSheets.length > 0 && (
                    <span className="experience-collapsed-photos" aria-hidden="true">
                      {previewSheets.map((sheet, index) => (
                        <span
                          key={sheet.id}
                          className="experience-collapsed-photo"
                          data-stack-index={index}
                          style={{ zIndex: previewSheets.length - index }}
                        >
                          <span className="experience-collapsed-photo-frame">
                            <img src={sheet.src} alt="" loading="lazy" decoding="async" draggable={false} />
                          </span>
                        </span>
                      ))}
                    </span>
                  )}
                  <motion.span
                    className="experience-collapsed-plus"
                    aria-hidden="true"
                    initial={shouldReduceMotion ? false : { scale: 0.4, rotate: -90 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={morph}
                  >
                    <svg viewBox="0 0 20 20" fill="none">
                      <path d="M10 4v12M4 10h12" />
                    </svg>
                  </motion.span>
                </button>
              </motion.div>
            )}
          </LayoutGroup>
        </div>
      </ExperienceCard>
    </motion.div>
  )
}

function goToContact(event: MouseEvent<HTMLAnchorElement>) {
  event.preventDefault()
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById('contact')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
  document.getElementById('contact-heading')?.focus({ preventScroll: true })
}

/** An upcoming role has no story to expand; keep its invitation in a compact row. */
function UpcomingExperienceBanner({ item }: { item: ExperienceItem }) {
  return (
    <article className="experience-upcoming-banner" data-exp-id={item.id}>
      <CategoryIcon kind={EXPERIENCE_ICON[item.id]} className="category-icon-heading" />
      <div className="experience-upcoming-copy">
        <h3>
          {item.org} <span>· {item.role}</span>
        </h3>
        {item.focus && <p>{item.focus}</p>}
      </div>
      <span className="experience-upcoming-location">{item.location}</span>
      <span className="experience-upcoming-actions">
        {resumeUrl && (
          <a className="experience-upcoming-resume" href={resumeUrl} target="_blank" rel="noopener">
            Résumé
          </a>
        )}
        <a className="experience-upcoming-contact" href="#contact" onClick={goToContact}>
          Get in touch
        </a>
      </span>
    </article>
  )
}

/** Compact cards used by the clickable topics in the intro. */
function ExperienceBody({ item, compact = false }: { item: ExperienceItem; compact?: boolean }) {
  const tagState = useExperienceTags()
  const highlights = item.highlights ?? []
  const bullets = (
    <ul className="exp-highlights">
      {highlights.map(highlight => (
        <li key={highlight.id} className="exp-highlight-item">
          {withTerms(highlight.bullet, item, tagState.active)}
        </li>
      ))}
    </ul>
  )

  const viewRole = () => {
    window.dispatchEvent(new CustomEvent('experience:open', { detail: item.id }))
    document.getElementById('experience')?.scrollIntoView({ block: 'start' })
    document.getElementById('experience-heading')?.focus({ preventScroll: true })
  }

  return (
    <>
      <p className="truenorth-card-body exp-card-summary">
        {withTerms(item.summary, item, tagState.active)}
      </p>
      {compact ? (
        <div className="intro-role-actions">
          <details>
            <summary>Highlights ({highlights.length})</summary>
            {bullets}
            <ExperienceTags item={item} state={tagState} interactive />
          </details>
          <button type="button" onClick={viewRole} aria-label={`View ${item.org} in Experience`}>
            View role <span aria-hidden="true">↓</span>
          </button>
        </div>
      ) : (
        <>
          {highlights.length > 0 && bullets}
          <ExperienceTags item={item} state={tagState} interactive />
        </>
      )}
    </>
  )
}

export function ExperienceTimeline({
  filterId,
  onHoverId,
  onManualHoverId,
  onLeaveId,
  registerCardRef,
}: {
  filterId?: 'watcloud' | 'hacktheridge'
  onHoverId?: (id: ExperienceId) => void
  onManualHoverId?: (id: ExperienceId) => void
  onLeaveId?: () => void
  registerCardRef?: (id: ExperienceId, element: HTMLElement | null) => void
}) {
  if (filterId) {
    const item = experienceItems.find(role => role.id === filterId)
    if (!item) return null
    return (
      <ExperienceCard className="intro-role-card">
        <ExperienceHeader item={item} />
        <ExperienceBody item={item} compact />
      </ExperienceCard>
    )
  }

  return (
    <div
      className="truenorth-timeline-container exp-timeline-container"
      aria-label="Experience timeline"
    >
      <div className="truenorth-spine" aria-hidden="true" />
      {experienceItems.map((item, index) => {
        const isCurrent = item.status === 'current'
        const isUpcoming = item.status === 'upcoming'

        return (
          <BlurFade
            key={item.id}
            delay={0.14 + index * 0.1}
            duration={0.45}
            yOffset={10}
            inViewMargin="-50px"
          >
            <div className={`truenorth-timeline-item ${isUpcoming ? 'exp-item-upcoming' : ''}`}>
              <div className="truenorth-stem" aria-hidden="true" />
              <div
                className="truenorth-year-node"
                aria-label={`${item.org} — ${item.period}`}
                onMouseEnter={() => onHoverId?.(item.id)}
                onMouseMove={() => onManualHoverId?.(item.id)}
                onMouseLeave={onLeaveId}
              >
                <span
                  className={`truenorth-year-text ${isCurrent ? 'exp-node-current' : ''} ${isUpcoming ? 'exp-node-upcoming' : ''}`}
                >
                  {tenure(item) ? (
                    <span className="exp-node-swap">
                      <span className="exp-node-face exp-node-rest">{item.nodeLabel}</span>
                      <span className="exp-node-face exp-node-alt" aria-hidden="true">
                        {tenure(item)}
                      </span>
                    </span>
                  ) : (
                    item.nodeLabel
                  )}
                </span>
              </div>

              <ExperienceCard
                className={`truenorth-card exp-card ${isUpcoming ? 'exp-card-upcoming' : ''}`}
                dataExpId={item.id}
                innerRef={(element) => registerCardRef?.(item.id, element)}
                onMouseEnter={() => onHoverId?.(item.id)}
                onMouseMove={() => onManualHoverId?.(item.id)}
                onMouseLeave={onLeaveId}
                onClick={() => onHoverId?.(item.id)}
              >
                <ExperienceHeader item={item} />
                <ExperienceBody item={item} />
              </ExperienceCard>
            </div>
          </BlurFade>
        )
      })}
    </div>
  )
}

const SCROLL_CLEARANCE = 88

export function ExperienceSection({ items = experienceItems }: { items?: ExperienceItem[] }) {
  const [activeId, setActiveId] = useState<ExperienceId | null>(
    () =>
      (
        items.find((item) => item.status === 'current') ??
        items.find((item) => item.status !== 'upcoming')
      )?.id ?? null,
  )
  const [hoveredId, setHoveredId] = useState<ExperienceId | null>(null)
  const [backdropStore] = useState(createBackdropStore)
  const [bearing, setBearing] = useState(0)
  const compassRef = useRef<HTMLSpanElement | null>(null)
  const panelRefs = useRef<Partial<Record<ExperienceId, HTMLDivElement | null>>>({})
  const pointedId = hoveredId ?? activeId

  useEffect(() => {
    backdropStore.set({ activeId, hoveredId })
  }, [backdropStore, activeId, hoveredId])

  useEffect(() => {
    const open = (event: Event) => {
      const id = (event as CustomEvent<ExperienceId>).detail
      if (items.some((item) => item.id === id && item.status !== 'upcoming')) setActiveId(id)
    }
    window.addEventListener('experience:open', open)
    return () => window.removeEventListener('experience:open', open)
  }, [items])

  // Collapsing a role above the picked one pulls the picked card up; keep it below the page header.
  const pickRole = (id: ExperienceId) => {
    const expanded = activeId ? panelRefs.current[activeId] : null
    const picked = panelRefs.current[id]
    if (
      expanded &&
      picked &&
      id !== activeId &&
      expanded.compareDocumentPosition(picked) & Node.DOCUMENT_POSITION_FOLLOWING
    ) {
      const delta = expanded.offsetHeight - picked.offsetHeight
      const predictedTop = picked.getBoundingClientRect().top - delta
      if (predictedTop < SCROLL_CLEARANCE) {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        window.scrollBy({
          top: predictedTop - SCROLL_CLEARANCE,
          behavior: reduced ? 'auto' : 'smooth',
        })
      }
    }
    setActiveId(id)
  }

  useEffect(() => {
    if (!pointedId) return
    let frame: number | null = null
    const aim = () => {
      frame = null
      const compass = compassRef.current
      const panel = panelRefs.current[pointedId]
      if (!compass || !panel) return
      const origin = compass.getBoundingClientRect()
      const target = panel.getBoundingClientRect()
      if (!origin.width || !origin.height) return // The rail is hidden on phones.
      if (origin.bottom < -200 || origin.top > window.innerHeight + 200) return
      const dx = target.left + target.width / 2 - (origin.left + origin.width / 2)
      const dy = target.top + target.height / 2 - (origin.top + origin.height / 2)
      // Whole degrees, so most scroll frames change nothing and skip the render.
      setBearing(Math.round((Math.atan2(dx, -dy) * 180) / Math.PI))
    }
    const scheduleAim = () => {
      if (frame === null) frame = requestAnimationFrame(aim)
    }
    aim()
    // Re-aim while cards morph or stories resize, not just when hover starts.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleAim)
    for (const panel of Object.values(panelRefs.current)) {
      if (panel) observer?.observe(panel)
    }
    if (compassRef.current) observer?.observe(compassRef.current)
    window.addEventListener('resize', scheduleAim)
    window.addEventListener('scroll', scheduleAim, { passive: true })
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', scheduleAim)
      window.removeEventListener('scroll', scheduleAim)
      if (frame !== null) cancelAnimationFrame(frame)
    }
  }, [pointedId])

  const section = (
    <section
      className="longform-section experience-section"
      id="experience"
      aria-labelledby="experience-heading"
    >
      <BlurFade delay={0.06} duration={0.5} yOffset={10}>
        <h2 id="experience-heading" className="longform-heading" tabIndex={-1}>
          <HeadingGrowth material="current">Experience</HeadingGrowth>
        </h2>
      </BlurFade>

      <div className="experience-showcase">
        <ol className="experience-timeline-list">
          {items.map((item, index) => {
            const isActive = activeId === item.id
            const isUpcoming = item.status === 'upcoming'

            return (
              <li
                key={item.id}
                className={`experience-timeline-row ${isActive ? 'is-active' : ''}`}
                onPointerEnter={(event) => {
                  if (event.pointerType !== 'touch') setHoveredId(item.id)
                }}
                onPointerLeave={() => setHoveredId(null)}
                onFocus={() => setHoveredId(item.id)}
                onBlur={() => setHoveredId(null)}
              >
                <BlurFade delay={0.12 + index * 0.05} duration={0.45} yOffset={8}>
                  <div className={`experience-timeline-item ${isActive ? 'is-active' : ''}`}>
                    {isUpcoming ? (
                      <span
                        ref={compassRef}
                        className="experience-compass px-tip-host"
                        aria-hidden="true"
                      >
                        <span className="experience-compass-art">
                          <CompassRose size={74} angle={bearing} />
                        </span>
                        <span className="px-tip" role="tooltip">
                          Next chapter
                        </span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        className={`experience-tab ${isActive ? 'is-active' : ''}`}
                        aria-expanded={isActive}
                        aria-controls={`experience-panel-${item.id}`}
                        aria-label={`${item.nodeLabel}: ${item.org}`}
                        onClick={() => pickRole(item.id)}
                      >
                        {tenure(item) ? (
                          <span className="exp-node-swap">
                            <span className="exp-node-face exp-node-rest">{item.nodeLabel}</span>
                            <span className="exp-node-face exp-node-alt" aria-hidden="true">
                              {tenure(item)}
                            </span>
                          </span>
                        ) : (
                          item.nodeLabel
                        )}
                      </button>
                    )}
                  </div>

                  <div
                    id={`experience-panel-${item.id}`}
                    ref={(element) => {
                      panelRefs.current[item.id] = element
                    }}
                    className="experience-panel"
                  >
                    {isUpcoming ? (
                      <UpcomingExperienceBanner item={item} />
                    ) : (
                      <ExperienceRoleCard
                        item={item}
                        expanded={activeId === item.id}
                        onExpand={() => pickRole(item.id)}
                      />
                    )}
                  </div>
                </BlurFade>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )

  return (
    <div className="experience-section-outer">
      <ExperienceBackdrop store={backdropStore} />
      {section}
    </div>
  )
}
