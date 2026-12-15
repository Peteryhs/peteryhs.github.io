import { type MouseEvent, type ComponentType, useEffect, useRef } from 'react'
import { BlurFade } from './BlurFade'
import { SunSystemsOrbit } from './SunSystemsOrbit'
import { AIDetectorMatrix } from './AIDetectorMatrix'
import { AgenticRoutingTree } from './AgenticRoutingTree'
import { HermesStarsBackdrop } from './HermesStarsBackdrop'
import { ProjectsContinuum } from './ProjectsContinuum'
import { projectsData, type ProjectItem } from '../content/projects'
import { useGitHubStars } from '../hooks/useGitHubStars'
import { clearProjectHover, setProjectHover, useIsProjectHovered } from '../hooks/projectHover'
import { openProject, projectHref } from '../hooks/useRoute'
import { PixelTip } from './PixelTip'
import { HeadingGrowth } from './HeadingGrowth'
import { loadCaseStudy } from '../hooks/caseStudyModule'

export function GithubIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`project-svg-icon ${className}`}
      viewBox="0 0 24 24"
      width="15"
      height="15"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
      />
    </svg>
  )
}

export function StarIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`project-svg-icon project-star-svg ${className}`}
      viewBox="0 0 24 24"
      width="13"
      height="13"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  )
}

export function ExternalArrowIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`project-svg-icon project-arrow-svg ${className}`}
      viewBox="0 0 24 24"
      width="12"
      height="12"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 17L17 7M17 7H8M17 7V16" />
    </svg>
  )
}

export function CaseArrowIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`project-svg-icon project-case-arrow ${className}`}
      viewBox="0 0 24 24"
      width="13"
      height="13"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}

export function MarketplaceIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`project-svg-icon ${className}`}
      viewBox="0 0 24 24"
      width="13"
      height="13"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
      <line x1="12" y1="22.08" x2="12" y2="12" />
    </svg>
  )
}

export function formatStars(stars: number): string {
  if (stars >= 1000) {
    return `${(stars / 1000).toFixed(stars >= 100000 ? 0 : 1)}k`
  }
  return stars.toString()
}

export function getMarketplaceLabel(url: string): string {
  if (url.includes('auto_tool_selecter')) return 'Auto Tool Selector'
  if (url.includes('exa_router')) return 'Exa Router Search'
  return 'Marketplace Tool'
}

// Touch taps synthesize mouseenter/leave; only real hover and keyboard focus drive the backdrops.
const isTouchLike = () => window.matchMedia('(hover: none), (pointer: coarse)').matches

export function ProjectCard({
  project,
  className = '',
  onHoverChange,
}: {
  project: ProjectItem
  className?: string
  onHoverChange?: (isHovered: boolean) => void
}) {
  const stars = useGitHubStars(project.repo)
  const starLabel = stars.count === null
    ? stars.status === 'loading' ? 'Loading GitHub stars' : 'GitHub stars unavailable'
    : `${stars.count.toLocaleString()} GitHub stars${stars.status === 'cached' ? ` · Last checked ${new Date(stars.updatedAt!).toLocaleString()}` : ''}`
  const handleMouseMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    e.currentTarget.style.setProperty('--mouse-x', `${x}px`)
    e.currentTarget.style.setProperty('--mouse-y', `${y}px`)
  }

  return (
    <article
      id={`project-${project.slug}`}
      data-project-card={project.slug}
      className={`bento-card project-card ${
        project.slug === 'sun-systems' || project.slug === 'ai-detector' ? 'card-has-hover-logo' : ''
      } ${className}`}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => {
        if (!isTouchLike()) onHoverChange?.(true)
      }}
      onMouseLeave={() => {
        if (!isTouchLike()) onHoverChange?.(false)
      }}
      onFocusCapture={(event) => {
        if ((event.target as Element).matches(':focus-visible')) onHoverChange?.(true)
      }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) onHoverChange?.(false)
      }}
    >
      <div className="bento-card-spotlight" aria-hidden="true" />
      <div className="bento-card-content project-card-inner">
        {/* Header: Title, Tagline & Star Counter */}
        <div className="project-card-header">
          <div className="project-card-heading-group">
            <div className="project-card-title-wrap">
              <h3
                className={`project-card-title ${
                  project.slug === 'sun-systems' || project.slug === 'ai-detector' ? 'has-hover-logo' : ''
                }`}
              >
                <span className="project-title-text">{project.name}</span>
              </h3>
            </div>
            <p className="project-card-tagline">{project.tagline}</p>
            {project.slug === 'sun-systems' && (
              <span className="project-title-logo-swap" aria-hidden="true">
                <img
                  src={`${import.meta.env.BASE_URL}assets/ss-lockup-dark.svg`}
                  alt="Sun Systems"
                  className="project-title-wordmark-img is-light-logo"
                  draggable={false}
                />
                <img
                  src={`${import.meta.env.BASE_URL}assets/ss-lockup-white.svg`}
                  alt="Sun Systems"
                  className="project-title-wordmark-img is-dark-logo"
                  draggable={false}
                />
              </span>
            )}
            {project.slug === 'ai-detector' && (
              <span className="project-title-logo-swap" aria-hidden="true">
                <img
                  src={`${import.meta.env.BASE_URL}assets/ai-detector-logo.png`}
                  alt="AI Detector"
                  className="project-title-logo-img"
                  draggable={false}
                />
              </span>
            )}
          </div>

          <div className="project-card-header-meta">
            {/* GitHub Stars (Muted GitHub style; hidden when unavailable to avoid dead placeholder dashes) */}
            {(stars.count !== null || stars.status === 'loading') && (
              <a className="project-card-star-count-wrap" href={`${project.links.github}/stargazers`}
                target="_blank" rel="noopener noreferrer" title={starLabel} aria-label={starLabel}
                aria-busy={stars.status === 'loading'}>
                <StarIcon />
                <span className="project-star-count">{stars.count === null ? '…' : formatStars(stars.count)}</span>
              </a>
            )}
          </div>
        </div>

        {/* Narrative Description */}
        <p className="project-card-description">{project.description}</p>

        {/* Stats Grid Metrics */}
        <div className="project-stats-grid">
          {Object.entries(project.stats).map(([label, value]) => {
            const note = project.statNotes?.[label]
            const body = (
              <>
                <span className="project-stat-value">{value}</span>
                <span className="project-stat-label">{label}</span>
              </>
            )
            return note ? (
              <PixelTip key={label} className="project-stat-pill" tip={note}>
                {body}
              </PixelTip>
            ) : (
              <div key={label} className="project-stat-pill">
                {body}
              </div>
            )
          })}
        </div>

        {/* Action Footer: Links, Repo, Marketplace */}
        <div className="project-card-footer">
          <a
            href={project.links.github}
            target="_blank"
            rel="noopener noreferrer"
            className="project-link-btn project-link-github"
            aria-label={`View ${project.name} on GitHub`}
          >
            <GithubIcon />
            <span className="project-repo-name">{project.repo}</span>
            <ExternalArrowIcon />
          </a>

          {project.links.marketplace?.map((url) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="project-link-btn project-link-marketplace"
              aria-label={`View on Open WebUI marketplace: ${getMarketplaceLabel(url)}`}
            >
              <MarketplaceIcon />
              <span>{getMarketplaceLabel(url)}</span>
              <ExternalArrowIcon />
            </a>
          ))}
          <a
            href={projectHref(project.slug)}
            className="project-link-btn project-link-case"
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
              event.preventDefault()
              openProject(project.slug, event.currentTarget.closest<HTMLElement>('[data-project-card]'))
            }}
            aria-label={`Read the ${project.name} breakdown`}
            onPointerEnter={() => void loadCaseStudy()}
            onFocus={() => void loadCaseStudy()}
          >
            <span>Breakdown</span>
            <CaseArrowIcon />
          </a>
        </div>
      </div>
    </article>
  )
}

function HoverBackdrop({ slug, Backdrop }: { slug: string; Backdrop: ComponentType<{ isActive: boolean }> }) {
  return <Backdrop isActive={useIsProjectHovered(slug)} />
}

// Stable per-card handlers so hovering never re-renders the cards.
const hoverHandlers: Record<string, (isHovered: boolean) => void> = Object.fromEntries(
  projectsData.map((project) => [project.slug, (isHovered: boolean) => setProjectHover(project.slug, isHovered)])
)

export function ProjectsBackdropStage() {
  return (
    <div className="projects-backdrop-stage" aria-hidden="true">
      <ProjectsContinuum />
      <HoverBackdrop slug="sun-systems" Backdrop={SunSystemsOrbit} />
      <HoverBackdrop slug="ai-detector" Backdrop={AIDetectorMatrix} />
      <HoverBackdrop slug="openwebui-agentic-tooling" Backdrop={AgenticRoutingTree} />
      <HoverBackdrop slug="hermes-contributions" Backdrop={HermesStarsBackdrop} />
    </div>
  )
}

export function ProjectsGrid({ isExpanded = false }: { isExpanded?: boolean }) {
  return (
    <>
      <div className={`projects-grid ${isExpanded ? 'is-expanded-view' : ''}`}>
        {projectsData.map((project, idx) => (
          <BlurFade
            key={project.slug}
            delay={isExpanded ? 0.05 + idx * 0.06 : 0.08 + idx * 0.08}
            duration={0.45}
            yOffset={10}
            inViewMargin="-40px"
          >
            <ProjectCard project={project} onHoverChange={hoverHandlers[project.slug]} />
          </BlurFade>
        ))}
      </div>
    </>
  )
}

export function ProjectsSection() {
  const sectionRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const section = sectionRef.current
    if (!section) return
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) clearProjectHover()
    })
    observer.observe(section)
    return () => {
      observer.disconnect()
      clearProjectHover()
    }
  }, [])

  return (
    <div className="projects-section-outer">
      <ProjectsBackdropStage />
      <section ref={sectionRef} className="longform-section projects-section" id="projects" aria-labelledby="projects-heading">
      <BlurFade delay={0.06} duration={0.5} yOffset={10}>
        <h2 id="projects-heading" className="longform-heading">
          <HeadingGrowth material="water">Projects</HeadingGrowth>
        </h2>
      </BlurFade>

      <ProjectsGrid />
    </section>
    </div>
  )
}

