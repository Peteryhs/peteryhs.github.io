import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useState, useRef, useEffect, useCallback } from 'react'
import {
  AboutBentoGrid,
  ProfileCard,
  LanguagesCard,
  WaterlooCard,
  CompEngFocusCard,
} from './components/AboutBento'
import { BlurFade, BlurFadeDisabled } from './components/BlurFade'
import { MagneticCursor } from './components/MagneticCursor'
import { TopicBlock } from './components/hero/TopicBlock'
import { ExternalLink, EmailLink } from './components/hero/SocialLink'
import { AnimatedThemeToggler } from './components/AnimatedThemeToggler'
import { WavingHand } from './components/WavingHand'
import { WebringBadge } from './components/WebringBadge'
import { FooterGoose } from './components/FooterGoose'
import { SecretsTracker } from './components/SecretsTracker'
import { InteractiveGridPattern } from './components/InteractiveGridPattern'
import { ProjectsSection, ProjectsGrid } from './components/ProjectsSection'
import { CompactProjectsGrid } from './components/CompactProjectsGrid'
import { PassionsSection, PhotographyExpandedView, MinecraftExpandedView } from './components/PassionsSection'
import {
  ContactSection,
  ContactExpandedView,
  GithubContactCard,
  LinkedInContactCard,
  EmailContactCard,
} from './components/ContactSection'
import { TrueNorthTimeline } from './components/TrueNorth'
import { ExperienceSection, ExperienceTimeline } from './components/ExperienceSection'
import { HeadingGrowth } from './components/HeadingGrowth'
import { BottomBounceEffect } from './components/BottomBounceEffect'
import { CommandPalette, CommandPaletteTrigger } from './components/CommandPalette'
import { preloadCaseStudy, useCaseStudy } from './hooks/caseStudyModule'
import { useRoute } from './hooks/useRoute'
import { resumeUrl, topicById, type Topic, type TopicId } from './content/site'
import type { BlockId } from './components/hero/blocks'

const ease = [0.16, 1, 0.3, 1] as const

/** Calls `done` once the window has scrolled to the top (or stopped trying); returns a cancel function. */
function whenScrolledToTop(done: () => void, timeoutMs = 2500) {
  const onScroll = () => {
    if (window.scrollY <= 1) finish()
  }
  const finish = () => {
    cancel()
    done()
  }
  const cancel = () => {
    window.clearTimeout(timer)
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('scrollend', finish)
  }
  const timer = window.setTimeout(finish, timeoutMs)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('scrollend', finish)
  return cancel
}

function ExpandedSection({ topic }: { topic: Topic }) {
  const reduce = useReducedMotion()
  const renderContent = () => {
    switch (topic.id) {
      case 'about':
        return (
          <div className="about-expanded-stack">
            <ProfileCard />
            <LanguagesCard autoPlayOnMount />
          </div>
        )
      case 'truenorth':
        return (
          <div className="expanded-cards-single">
            <TrueNorthTimeline />
          </div>
        )
      case 'experience':
        return (
          <div className="expanded-cards-single">
            <ExperienceTimeline />
          </div>
        )
      case 'watcloud':
        return (
          <div className="expanded-cards-single">
            <ExperienceTimeline filterId="watcloud" />
          </div>
        )
      case 'hacktheridge':
        return (
          <div className="expanded-cards-single">
            <ExperienceTimeline filterId="hacktheridge" />
          </div>
        )
      case 'electronics':
        return (
          <div className="expanded-cards-single">
            <TrueNorthTimeline filterKey="electronics" />
          </div>
        )
      case 'systems':
        return (
          <div className="expanded-cards-single">
            <TrueNorthTimeline filterKey="systems" />
          </div>
        )
      case 'ml':
        return (
          <div className="expanded-cards-single">
            <TrueNorthTimeline filterKey="ml" />
          </div>
        )
      case 'waterloo':
        return (
          <div className="expanded-cards-single">
            <WaterlooCard />
          </div>
        )
      case 'compeng':
        return (
          <div className="expanded-cards-single">
            <CompEngFocusCard />
          </div>
        )
      case 'projects':
        return (
          <div className="expanded-cards-single">
            <CompactProjectsGrid />
          </div>
        )
      case 'passions':
      case 'photography':
        return (
          <div className="expanded-cards-single">
            <PhotographyExpandedView />
          </div>
        )
      case 'minecraft':
        return (
          <div className="expanded-cards-single">
            <MinecraftExpandedView />
          </div>
        )
      case 'github':
        return (
          <div className="expanded-cards-single">
            <GithubContactCard standalone />
          </div>
        )
      case 'linkedin':
        return (
          <div className="expanded-cards-single">
            <LinkedInContactCard standalone />
          </div>
        )
      case 'email':
        return (
          <div className="expanded-cards-single">
            <EmailContactCard standalone />
          </div>
        )
      case 'contact':
        return (
          <div className="expanded-cards-single">
            <ContactExpandedView />
          </div>
        )
      default:
        return (
          <div className="expanded-items-grid">
            {topic.items?.map((item) => (
              <article key={item.title} className="bento-card">
                <h3 className="bento-card-title">{item.title}</h3>
                <p className="bento-card-body">{item.text}</p>
              </article>
            ))}
          </div>
        )
    }
  }

  return (
    <motion.section
      id={`topic-${topic.id}`}
      className={`expanded-section expanded-section-${topic.id}`}
      aria-label={topic.title}
      initial={reduce ? false : { opacity: 0, height: 0, filter: 'blur(10px)', y: -6 }}
      animate={{
        opacity: 1,
        height: 'auto',
        filter: 'blur(0px)',
        y: 0,
        transition: reduce
          ? { duration: 0 }
          : {
              height: { duration: 0.42, ease },
              opacity: { duration: 0.35, ease },
              filter: { duration: 0.35, ease },
              y: { duration: 0.35, ease },
            },
      }}
      exit={
        reduce
          ? { opacity: 0, transition: { duration: 0 } }
          : {
              opacity: 0,
              height: 0,
              filter: 'blur(10px)',
              y: -6,
              transition: {
                height: { duration: 0.38, ease },
                opacity: { duration: 0.28, ease },
                filter: { duration: 0.28, ease },
                y: { duration: 0.28, ease },
              },
            }
      }
      onClick={(e) => e.stopPropagation()}
    >
      <div className="expanded-section-content">
        {renderContent()}
      </div>
    </motion.section>
  )
}

function LongFormSection({ topicId }: { topicId: 'about' | 'projects' | 'passions' | 'contact' }) {
  const topic = topicById[topicId]
  const aboutRef = useRef<HTMLElement>(null)

  if (topicId === 'about') {
    return (
      <div className="about-section-outer" ref={aboutRef as any}>
        <InteractiveGridPattern sectionRef={aboutRef} />
        <section
          className="longform-section about-longform-section"
          id="about"
          aria-labelledby="about-heading"
        >
          <div className="about-longform-inner">
            <BlurFade delay={0.06} duration={0.5} yOffset={10}>
              <h2 id="about-heading" className="longform-heading">
                <HeadingGrowth material="flowers">About Me</HeadingGrowth>
              </h2>
            </BlurFade>
            <AboutBentoGrid />
          </div>
        </section>
      </div>
    )
  }

  if (topicId === 'projects') {
    return <ProjectsSection />
  }

  if (topicId === 'passions') {
    return <PassionsSection />
  }

  if (topicId === 'contact') {
    return <ContactSection />
  }

  return (
    <BlurFade delay={0.1} inViewMargin="-60px">
      <section className="longform-section" id={topic.id} aria-labelledby={`${topic.id}-heading`}>
        <h2 id={`${topic.id}-heading`} className="longform-heading">{topic.title}</h2>
        <div className="longform-grid">
          {topic.items?.map((item) => (
            <article key={item.title} className="longform-card">
              <h3>
                {item.title}
                {item.tag && <small className="item-tag"> · {item.tag}</small>}
              </h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </section>
    </BlurFade>
  )
}

export default function App() {
  const route = useRoute()
  const caseModule = useCaseStudy(route.name === 'project')
  useEffect(() => preloadCaseStudy(), [])
  const [activeId, setActiveId] = useState<TopicId | null>(null)

  // Click anywhere outside expanded cards to animate them out
  useEffect(() => {
    if (!activeId) return

    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (target.closest('.expanded-section') || target.closest('.topic-block')) {
        return
      }
      setActiveId(null)
    }

    // Escape from inside the open topic returns focus to its block and closes it.
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      const target = e.target instanceof Element ? e.target : null
      if (!target || target.closest('[role="dialog"]')) return
      if (!target.closest('.topic-block[aria-expanded="true"], .expanded-section')) return
      const opener =
        document.querySelector<HTMLElement>(`.topic-block[aria-controls="topic-${activeId}"]`) ??
        document.querySelector<HTMLElement>('.topic-block[aria-expanded="true"]')
      opener?.focus({ preventScroll: true })
      setActiveId(null)
    }

    document.addEventListener('pointerdown', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [activeId])

  // From the command palette: bring the intro into view, then expand the topic.
  // Expanding waits for the scroll to finish: motion restores the scroll position
  // while it measures the card's height, which cancels a smooth scroll in flight.
  const cancelPendingTopic = useRef<(() => void) | null>(null)
  const openTopic = useCallback((id: TopicId) => {
    cancelPendingTopic.current?.()
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce || window.scrollY <= 1) {
      window.scrollTo({ top: 0, behavior: 'auto' })
      setActiveId(id)
      return
    }
    cancelPendingTopic.current = whenScrolledToTop(() => {
      cancelPendingTopic.current = null
      // An interrupted scroll must not open a topic that is now off screen.
      if (window.scrollY <= 1) setActiveId(id)
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])
  useEffect(() => () => cancelPendingTopic.current?.(), [])

  const handleSelect = (id: TopicId) => {
    cancelPendingTopic.current?.()
    cancelPendingTopic.current = null
    setActiveId((prev) => (prev === id ? null : id))
  }

  const block = (id: BlockId) => <TopicBlock id={id} expanded={activeId === id} onSelect={handleSelect} />

  const showAfter = (...ids: TopicId[]) => {
    const isMatching = Boolean(activeId && ids.includes(activeId))
    return (
      <AnimatePresence mode="wait">
        {isMatching && activeId && (
          <ExpandedSection key={activeId} topic={topicById[activeId]} />
        )}
      </AnimatePresence>
    )
  }

  return (
    <>
      <nav className="site-controls" aria-label="Site controls">
        {route.name === 'project' && caseModule && <caseModule.CaseBack />}
        <CommandPaletteTrigger />
        <AnimatedThemeToggler />
      </nav>
      <CommandPalette onOpenTopic={openTopic} />
      <MagneticCursor />

      <BottomBounceEffect enableEndPoem={route.name === 'home'}>
        {route.name === 'project' && caseModule && (
          <main className="case-main">
            <caseModule.CaseStudyPage key={route.slug} slug={route.slug} />
          </main>
        )}
        {/* The home page stays mounted (just hidden) behind a case study, so
            coming back doesn't replay every entrance animation and the card
            is there to morph into. */}
        <main hidden={route.name === 'project'}>
          <header className="intro" id="top">
        <div className="intro-container">
          <div className="intro-group">
            <BlurFade delay={0.06} yOffset={12}>
              <p className="intro-sentence">
                Hi <WavingHand />, I am{' '}
                <span className="no-wrap">{block('about')}.</span>
              </p>
            </BlurFade>
            {showAfter('about')}
          </div>

          <div className="intro-group">
            <BlurFade delay={0.14} yOffset={12}>
              <p className="intro-sentence">
                A student at the {block('waterloo')} studying{' '}
                <span className="no-wrap">{block('compeng')}.</span>
              </p>
            </BlurFade>
            {showAfter('waterloo', 'compeng')}
          </div>

          <div className="intro-group">
            <BlurFade delay={0.22} yOffset={12}>
              <p className="intro-sentence">
                Currently building infra at <span className="no-wrap">{block('watcloud')},</span> and previously organized{' '}
                <span className="no-wrap">{block('hacktheridge')}.</span>
              </p>
            </BlurFade>
            {showAfter('watcloud', 'hacktheridge', 'experience')}
          </div>

          <div className="intro-group">
            <BlurFade delay={0.3} yOffset={12}>
              <p className="intro-sentence">
                I love making {block('projects')} across <span className="no-wrap">{block('systems')},</span> {block('ml')} and{' '}
                <span className="no-wrap">{block('electronics')}.</span>
              </p>
            </BlurFade>
            {showAfter('projects', 'systems', 'ml', 'electronics', 'truenorth')}
          </div>

          <div className="intro-group">
            <BlurFade delay={0.38} yOffset={12}>
              <p className="intro-sentence">
                Besides that, I love <span className="no-wrap">{block('minecraft')},</span> {block('photography')} and{' '}
                <span className="no-wrap">creative tinkering.</span>
              </p>
            </BlurFade>
            {showAfter('minecraft', 'photography', 'passions')}
          </div>

          <div className="intro-group">
            <BlurFade delay={0.46} yOffset={12}>
              <p className="intro-sentence">
                You can spot me on the internet via <span className="no-wrap"><ExternalLink kind="github" />,</span> <span className="no-wrap"><ExternalLink kind="linkedin" />,</span>{' '}
                <EmailLink />
                {resumeUrl && (
                  <>
                    {' '}
                    or grab my <span className="no-wrap"><ExternalLink kind="resume" />.</span>
                  </>
                )}
              </p>
            </BlurFade>
            {showAfter('contact', 'github', 'linkedin', 'email')}
          </div>

          <BlurFade delay={0.54} yOffset={12}>
            <p className="intro-sentence intro-signoff">See you around!</p>
          </BlurFade>
        </div>
      </header>

      <BlurFadeDisabled>
        <div className="longform-content">
          <div className="longform-container">
            <LongFormSection topicId="about" />
            <ExperienceSection />
            <LongFormSection topicId="projects" />
            <LongFormSection topicId="passions" />
            <LongFormSection topicId="contact" />

            <footer className="site-footer">
              <FooterGoose />
              <div className="site-footer-inner">
                <p className="site-footer-text">
                  © {new Date().getFullYear()} Peter Shao. All rights reserved.
                </p>
                <div className="site-footer-tools">
                  <SecretsTracker />
                  <WebringBadge />
                </div>
              </div>
            </footer>
          </div>
        </div>
      </BlurFadeDisabled>
    </main>
  </BottomBounceEffect>
</>
)
}
