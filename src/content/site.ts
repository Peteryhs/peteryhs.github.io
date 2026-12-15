import { projectsData } from './projects'
import type { IconKind } from '../components/CategoryIcon'

export type TopicId =
  | 'about'
  | 'experience'
  | 'watcloud'
  | 'hacktheridge'
  | 'truenorth'
  | 'electronics'
  | 'systems'
  | 'ml'
  | 'waterloo'
  | 'compeng'
  | 'projects'
  | 'passions'
  | 'photography'
  | 'minecraft'
  | 'contact'
  | 'github'
  | 'linkedin'
  | 'email'

export type Topic = {
  id: TopicId
  title: string
  shortTitle: string
  preview: string
  description: string
  items?: { title: string; text: string; tag?: string }[]
}

export type FocusId = 'electronics' | 'systems' | 'ml'

interface FocusTrack {
  id: FocusId
  year: string
  kind: IconKind
  title: string
  body: string
  summary: string
  stack: string
  linkLabel: string
  projectSlug?: string
  scrollTarget?: string
}

// The introduction, About section and timeline each show part of the same story.
export const focusTracks: FocusTrack[] = [
  {
    id: 'systems',
    year: '2022',
    kind: 'systems',
    title: 'Distributed systems',
    body: 'I turned a broken HP laptop into Casa, my home server. My family and friends use it to back up photos and share files.',
    summary: 'I run a homelab for family and friends and help maintain the WATcloud cluster at Waterloo.',
    stack: 'Slurm · Kubernetes · CrowdSec',
    linkLabel: 'Sun Systems',
    projectSlug: 'sun-systems',
  },
  {
    id: 'ml',
    year: '2023',
    kind: 'machine-learning',
    title: 'Machine learning',
    body: 'Google’s Magic Eraser got me curious about AI. A teammate and I later rebuilt the Pangram text detector using public data.',
    summary: 'I reproduce results from research papers, fine-tune open models and work on making inference faster.',
    stack: 'PyTorch · Fine-tuning · Evals',
    linkLabel: 'AI Detector',
    projectSlug: 'ai-detector',
  },
  {
    id: 'electronics',
    year: '2018',
    kind: 'electronics',
    title: 'Electronics',
    body: 'I like opening up broken hardware to see how it works. With cameras, I’m especially curious about how a sensor reading becomes a photo.',
    summary: 'I tinker with microcontrollers, explore how cameras process images and repair broken hardware.',
    stack: 'Embedded · Imaging · PCBs',
    linkLabel: 'Camera gear',
    scrollTarget: 'hobbies-gear',
  },
]

export const trueNorthItems = [...focusTracks].sort((a, b) => a.year.localeCompare(b.year))

export const topics: Topic[] = [
  {
    id: 'about',
    title: 'About Me',
    shortTitle: 'About',
    preview: 'Peter Shao · Oakville & Waterloo · homelab, cameras and languages',
    description: 'A snapshot of who I am, what I build, and what I speak.',
    items: [
      { title: 'Location', text: 'Oakville & Waterloo, ON' },
      { title: 'Program', text: 'Computer Engineering @ University of Waterloo' },
      { title: 'Free time', text: 'Homelab, cameras, and audio gear' },
    ],
  },
  {
    id: 'experience',
    title: 'Experience',
    shortTitle: 'Experience',
    preview: 'WATonomous infrastructure & Hack the Ridge web/brand.',
    description: 'Production cluster infrastructure and hackathon web development & brand design.',
  },
  {
    id: 'watcloud',
    title: 'WATonomous',
    shortTitle: 'WATonomous',
    preview: 'Infrastructure Engineer · WATcloud · Slurm, Kubernetes & Proxmox',
    description: 'Operate production Slurm, Kubernetes, and Proxmox infrastructure serving 22 teams, labs, and course groups.',
  },
  {
    id: 'hacktheridge',
    title: 'Hack the Ridge',
    shortTitle: 'Hack the Ridge',
    preview: 'Director of Web Development & Brand Design · Oakville, ON',
    description: 'Led the web stack and brand design for a 150+ participant hackathon, contributing to 2× registration growth.',
  },
  {
    id: 'truenorth',
    title: 'True North',
    shortTitle: 'True North',
    preview: 'How I got into electronics, distributed systems, and machine learning.',
    description: 'Three interests that started with things I wanted to understand.',
    items: trueNorthItems.map(({ year, title, body }) => ({ title, text: body, tag: year })),
  },
  {
    id: 'electronics',
    title: 'Electronics & Hardware',
    shortTitle: 'Electronics',
    preview: 'Microcontrollers, PCBs, hardware repair and camera gear',
    description: 'Hardware customizations, embedded firmware, and camera engineering.',
  },
  {
    id: 'systems',
    title: 'Distributed Systems',
    shortTitle: 'Systems',
    preview: 'Sun Systems, WATcloud, Linux, Docker, Kubernetes and edge networking',
    description: 'Edge networking, Linux servers, clustering, and data security.',
  },
  {
    id: 'ml',
    title: 'Machine Learning',
    shortTitle: 'ML',
    preview: 'Pangram, AI Detector, PyTorch, fine-tuning and inference',
    description: 'Applied machine learning, generative models, and inference acceleration.',
  },
  {
    id: 'waterloo',
    title: 'University of Waterloo',
    shortTitle: 'Waterloo',
    preview: 'Computer Engineering ’31 · ECE Co-op · Stream 8',
    description: 'University of Waterloo, Computer Engineering, class of 2031.',
  },
  {
    id: 'compeng',
    title: 'Computer Engineering',
    shortTitle: 'CompEng',
    preview: focusTracks.map(track => track.title).join(' · '),
    description: 'My interests in computer engineering.',
    items: focusTracks.map(track => ({ title: track.title, text: track.summary })),
  },
  {
    id: 'projects',
    title: 'Projects',
    shortTitle: 'Projects',
    preview: projectsData.map(project => project.name).join(' · '),
    description: 'Open-source tools, machine learning and my homelab.',
    items: projectsData.map(project => ({ title: project.name, text: project.tagline })),
  },
  {
    id: 'passions',
    title: 'Hobbies',
    shortTitle: 'Hobbies',
    preview: 'Photography, camera gear, recap videos, and Minecraft.',
    description: 'Capturing moments, recap videos, Minecraft SMPs, and homelab hosting.',
    items: [
      { title: 'Photography', text: 'Trips, spontaneous walks, recap videos, and camera kit.' },
      { title: 'Minecraft', text: '1.8 PvP, SMPs, Prominence II, DeceasedCraft, and hosting.' },
    ],
  },
  {
    id: 'photography',
    title: 'Photography & Video Production',
    shortTitle: 'Photography',
    preview: 'Photo walks, recap videos, camera gear, Insta360, Sony and Pixel',
    description: 'Capturing moments, recap videos, and camera kit.',
  },
  {
    id: 'minecraft',
    title: 'Minecraft',
    shortTitle: 'Minecraft',
    preview: 'Bed Wars, SMPs, Prominence II, DeceasedCraft and hosting',
    description: '1.8 PvP, SMPs, Prominence II, DeceasedCraft, and hosting.',
  },
  {
    id: 'contact',
    title: 'Contact',
    shortTitle: 'Contact',
    preview: 'GitHub, LinkedIn, or email — drop a note anytime.',
    description: 'Let’s connect for collaborations, internships, or interesting ideas.',
    items: [
      { title: 'GitHub', text: 'github.com/Peteryhs — code, tools & active builds.', tag: 'Code' },
      { title: 'LinkedIn', text: 'Connect professionally and see past chapters.', tag: 'Network' },
      { title: 'Email', text: 'Drop a line with an idea, question, or opportunity.', tag: 'Direct' },
    ],
  },
  {
    id: 'github',
    title: 'GitHub',
    shortTitle: 'GitHub',
    preview: 'Open-source repositories, active experiments, and hobby code',
    description: 'Peteryhs & ShaoRou459 on GitHub.',
  },
  {
    id: 'linkedin',
    title: 'LinkedIn',
    shortTitle: 'LinkedIn',
    preview: 'Professional background, hackathons, and engineering co-op',
    description: 'Peter Shao on LinkedIn.',
  },
  {
    id: 'email',
    title: 'Email',
    shortTitle: 'Email',
    preview: 'Always open to chat about engineering ideas & opportunities',
    description: 'contact@mail.peteryhs.com',
  },
]

export const topicById = Object.fromEntries(
  topics.map((topic) => [topic.id, topic]),
) as Record<TopicId, Topic>

/** Put the PDF at public/resume.pdf and set this to '/resume.pdf' to show résumé links. */
export const resumeUrl: string | null = '/resume.pdf'
