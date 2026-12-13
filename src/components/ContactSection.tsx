import { type MouseEvent, useState } from 'react'
import { BlurFade } from './BlurFade'
import { resumeUrl } from '../content/site'
import { CopyChip } from './CopyChip'
import { HeadingGrowth } from './HeadingGrowth'
import { LocalClock } from './LocalClock'

interface BentoCardProps {
  children: React.ReactNode
  className?: string
  standalone?: boolean
  id?: string
  onClick?: (e: MouseEvent<HTMLElement>) => void
}

function BentoCardWrapper({
  children,
  className = '',
  standalone = false,
  id,
  onClick,
}: BentoCardProps) {
  const handleMouseMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    e.currentTarget.style.setProperty('--mouse-x', `${x}px`)
    e.currentTarget.style.setProperty('--mouse-y', `${y}px`)
  }

  return (
    <article
      id={id}
      className={`bento-card ${className} ${standalone ? 'is-standalone' : ''}`}
      onMouseMove={handleMouseMove}
      onClick={onClick}
    >
      <div className="bento-card-spotlight" aria-hidden="true" />
      <div className="bento-card-content">{children}</div>
    </article>
  )
}

function DefaultGithubAvatar() {
  return (
    <svg
      className="contact-avatar-fallback"
      viewBox="0 0 24 24"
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

function DefaultLinkedInAvatar() {
  return (
    <svg
      className="contact-avatar-fallback"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
    </svg>
  )
}

function DefaultEmailAvatar() {
  return (
    <svg
      className="contact-avatar-fallback"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  )
}

const EMAIL = 'contact@mail.peteryhs.com'
const MAILTO = `mailto:${EMAIL}`

export function DiagonalArrowSvg({ className = 'contact-arrow' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4.5 11.5 11.5 4.5" />
      <path d="M5.5 4.5h6v6" />
    </svg>
  )
}

function DefaultResumeAvatar() {
  return (
    <svg
      className="contact-avatar-fallback"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <path d="M8 13h8M8 17h5" />
    </svg>
  )
}

type ChannelBrand = 'github' | 'linkedin' | 'email' | 'resume'

interface ChannelRowProps {
  id?: string
  label: string
  handle: string
  href: string
  brand: ChannelBrand
  avatarUrl?: string
  fallbackAvatarUrl?: string
  avatarAlt?: string
  external?: boolean
}

function FallbackAvatar({ brand }: { brand: ChannelBrand }) {
  if (brand === 'linkedin') return <DefaultLinkedInAvatar />
  if (brand === 'email') return <DefaultEmailAvatar />
  if (brand === 'resume') return <DefaultResumeAvatar />
  return <DefaultGithubAvatar />
}

function ChannelRow({
  id,
  label,
  handle,
  href,
  brand,
  avatarUrl,
  fallbackAvatarUrl,
  avatarAlt = '',
  external = true,
}: ChannelRowProps) {
  const [currentSrc, setCurrentSrc] = useState(avatarUrl)
  const [hasError, setHasError] = useState(!avatarUrl)

  const handleError = () => {
    if (fallbackAvatarUrl && currentSrc !== fallbackAvatarUrl) {
      setCurrentSrc(fallbackAvatarUrl)
    } else {
      setHasError(true)
    }
  }

  return (
    <a
      id={id}
      href={href}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
      className="contact-channel-row"
      data-brand={brand}
    >
      <span className="contact-channel-avatar">
        {!hasError && currentSrc ? (
          <img
            src={currentSrc}
            alt={avatarAlt}
            className="contact-avatar-img"
            loading="lazy"
            onError={handleError}
          />
        ) : (
          <FallbackAvatar brand={brand} />
        )}
      </span>
      <span className="contact-channel-text">
        <span className="contact-channel-label">{label}</span>
        <span className="contact-channel-handle">{handle}</span>
      </span>
      <DiagonalArrowSvg />
    </a>
  )
}

const GITHUB_MAIN: ChannelRowProps = {
  label: 'GitHub',
  handle: '@Peteryhs · main',
  href: 'https://github.com/Peteryhs',
  brand: 'github',
  avatarUrl: 'https://github.com/Peteryhs.png',
  avatarAlt: 'Peteryhs on GitHub',
}

const GITHUB_PROJECTS: ChannelRowProps = {
  label: 'GitHub',
  handle: '@ShaoRou459 · projects',
  href: 'https://github.com/ShaoRou459',
  brand: 'github',
  avatarUrl: 'https://github.com/ShaoRou459.png',
  avatarAlt: 'ShaoRou459 on GitHub',
}

const linkedInRow = (): ChannelRowProps => ({
  label: 'LinkedIn',
  handle: 'in/peter-shao-ysh',
  href: 'https://www.linkedin.com/in/peter-shao-ysh/',
  brand: 'linkedin',
  avatarUrl: `${import.meta.env.BASE_URL}peter-photo.jpg`,
  fallbackAvatarUrl: 'https://github.com/Peteryhs.png',
  avatarAlt: 'Peter Shao on LinkedIn',
})

const resumeRow = (url: string): ChannelRowProps => ({
  label: 'Résumé',
  handle: 'Peter Shao · PDF',
  href: url,
  brand: 'resume',
})

function ChannelCard({
  id,
  className,
  standalone,
  children,
}: {
  id?: string
  className: string
  standalone: boolean
  children: React.ReactNode
}) {
  return (
    <BentoCardWrapper id={id} className={`contact-card contact-channel-card ${className}`} standalone={standalone}>
      <div className="contact-channels">{children}</div>
    </BentoCardWrapper>
  )
}

export function GithubContactCard({ standalone = false }: { standalone?: boolean }) {
  return (
    <ChannelCard className="github-contact-card" standalone={standalone}>
      <ChannelRow {...GITHUB_MAIN} id={!standalone ? 'contact-github' : undefined} />
      <ChannelRow {...GITHUB_PROJECTS} />
    </ChannelCard>
  )
}

export function LinkedInContactCard({ standalone = false }: { standalone?: boolean }) {
  return (
    <ChannelCard className="linkedin-contact-card" standalone={standalone}>
      <ChannelRow {...linkedInRow()} id={!standalone ? 'contact-linkedin' : undefined} />
    </ChannelCard>
  )
}

export function EmailContactCard({ standalone = false }: { standalone?: boolean }) {
  return (
    <ChannelCard className="email-contact-card" standalone={standalone}>
      <div className="contact-channel-row contact-channel-row-email">
        <a
          id={!standalone ? 'contact-email' : undefined}
          href={MAILTO}
          className="contact-channel-email-link"
          aria-label={`Email: ${EMAIL}`}
        >
          <span className="contact-channel-avatar">
            <DefaultEmailAvatar />
          </span>
          <span className="contact-channel-text">
            <span className="contact-channel-label">Email</span>
            <span className="contact-channel-handle">{EMAIL}</span>
          </span>
        </a>
        {!standalone && (
          <CopyChip className="contact-copy" value={EMAIL} rest="Copy" done="Copied!" label="Copy my email address" />
        )}
      </div>
    </ChannelCard>
  )
}

export function ResumeContactCard({ url }: { url: string }) {
  return (
    <ChannelCard className="resume-contact-card" standalone={false}>
      <ChannelRow {...resumeRow(url)} id="contact-resume" />
    </ChannelCard>
  )
}

function ContactBoard({ standalone = false }: { standalone?: boolean }) {
  return (
    <BentoCardWrapper className="contact-board" standalone={standalone}>
      <div className="contact-board-grid">
        <div className="contact-direct">
          <LocalClock />
          <div className="contact-direct-body">
            <p className="contact-lead">
              Email works best for co-op roles, infra questions, or anything you are building.
            </p>
            <CopyChip
              className="contact-email-link"
              value={EMAIL}
              rest={EMAIL}
              done="Copied!"
              label="Copy my email address"
            />
          </div>
          <div className="contact-actions">
            <a href={MAILTO} className="contact-action-primary">
              <span>Send email</span>
              <DiagonalArrowSvg />
            </a>
          </div>
        </div>
        <div className="contact-channels">
          <ChannelRow {...GITHUB_MAIN} id={!standalone ? 'contact-github' : undefined} />
          <ChannelRow {...GITHUB_PROJECTS} />
          <ChannelRow {...linkedInRow()} id={!standalone ? 'contact-linkedin' : undefined} />
          {resumeUrl && <ChannelRow {...resumeRow(resumeUrl)} id={!standalone ? 'contact-resume' : undefined} />}
        </div>
      </div>
    </BentoCardWrapper>
  )
}

export function ContactExpandedView() {
  const handleScrollToContact = () => {
    const el = document.getElementById('contact-github') || document.getElementById('contact')
    if (el) {
      el.scrollIntoView({ block: 'start' })
    }
  }

  return (
    <div className="contact-expanded-wrap" onClick={handleScrollToContact}>
      <BlurFade delay={0.04} duration={0.42} yOffset={8}>
        <ContactBoard standalone />
      </BlurFade>
    </div>
  )
}

export function ContactSection() {
  return (
    <section className="longform-section contact-section" id="contact" aria-labelledby="contact-heading">
      <BlurFade delay={0.06} duration={0.5} yOffset={10}>
        <div className="contact-heading-row">
          <h2 id="contact-heading" className="longform-heading" tabIndex={-1}>
            <HeadingGrowth material="xp">Contact</HeadingGrowth>
          </h2>
        </div>
      </BlurFade>

      <BlurFade delay={0.12} duration={0.45} yOffset={10}>
        <ContactBoard />
      </BlurFade>
    </section>
  )
}
