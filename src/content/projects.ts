export interface ProjectItem {
  slug: string
  name: string
  tagline: string
  repo: string
  description: string
  stats: Record<string, string | number>
  /** One line of detail per stat, shown on hover. Each restates the case study. */
  statNotes?: Record<string, string>
  notes?: string
  links: {
    github: string
    marketplace?: string[]
  }
}

// The home card and case study charts report the same ROC-AUC percentages.
export const detectorAuc = { essays: 93.4, clean: 89.2, attacked: 81.0 } as const

export const projectsData: ProjectItem[] = [
  {
    slug: 'openwebui-agentic-tooling',
    name: 'Open WebUI Agentic Tooling Suite',
    tagline: 'Automatic tool selection and adaptive search',
    repo: 'ShaoRou459/OpenWebUI-Agentic-Tooling',
    description:
      'I built two plugins for Open WebUI so users stop picking tools by hand. Auto Tool Selector reads the chat and picks a tool for each prompt. Exa Router Search digs deeper when a question needs more research.',
    stats: {
      'Combined downloads': '1,064+',
      Releases: '6',
    },
    statNotes: {
      'Combined downloads': '767 Auto Tool Selector + 297 Exa Router Search',
    },
    links: {
      github: 'https://github.com/ShaoRou459/OpenWebUI-Agentic-Tooling',
      marketplace: [
        'https://openwebui.com/posts/auto_tool_selecter_add9aede',
        'https://openwebui.com/t/sdjfhsud/exa_router_search',
      ],
    },
  },
  {
    slug: 'ai-detector',
    name: 'AI Detector, Probably',
    tagline: 'How well can a detector spot writing from models it’s never seen?',
    repo: 'anaqvi02/we-have-pangram-at-home',
    description:
      'A teammate and I rebuilt the Pangram detector using public data. I prepared the data and trained DeBERTa-v3-large for three epochs in about 90 minutes on one H100. I measured ROC-AUC on 4,000 held-out essays and on RAID essays before and after adversarial edits.',
    stats: {
      'ROC-AUC, held-out essays': `${detectorAuc.essays}%`,
      'ROC-AUC, clean RAID': `${detectorAuc.clean}%`,
      'ROC-AUC, attacked RAID': `${detectorAuc.attacked.toFixed(1)}%`,
    },
    statNotes: {
      'ROC-AUC, held-out essays':
        'How often it scores an AI essay above a human one. Accuracy on these 4,000 essays was 85.4%.',
      'ROC-AUC, clean RAID': 'Unmodified essays from generators absent from training. Accuracy was 84.1%.',
      'ROC-AUC, attacked RAID': 'The RAID essays after adversarial edits. Accuracy was 76.4%.',
    },
    notes:
      'At 80% recall, adversarial edits pushed the false positive rate from 12% to 27%.',
    links: {
      github: 'https://github.com/anaqvi02/we-have-pangram-at-home',
    },
  },
  {
    slug: 'sun-systems',
    name: 'Sun Systems',
    tagline: 'A homelab for family and friends',
    repo: 'Peteryhs/Server',
    description:
      'I turned a broken HP laptop into Casa, my home server. It now runs alongside a RackNerd VPS. The VPS forwards photos and files to Immich and Nextcloud without decrypting them, so the data stays private all the way to Casa.',
    stats: {
      Storage: '13 TB',
      Containers: '20+',
      'First build': '2022',
    },
    statNotes: {
      Storage: '12 TB of it is a single Ultrastar',
      Containers: 'Split between Casa at home and a VPS',
      'First build': 'Now on build five, from a single computer by my desk',
    },
    links: {
      github: 'https://github.com/Peteryhs/Server',
    },
  },
  {
    slug: 'hermes-contributions',
    name: 'Contributions to Hermes Agent',
    tagline: 'Security, desktop reliability, and interface fixes',
    repo: 'NousResearch/hermes-agent',
    description:
      'I fixed a bug that exposed secret environment variables in terminal output. Two more fixes helped the desktop launcher find the right Python interpreter. I also updated the dashboard login screen to match the main site.',
    stats: {
      'Upstream pull requests': '4',
    },
    statNotes: {
      'Upstream pull requests': '1 security, 2 reliability, 1 UI/UX',
    },
    links: {
      github: 'https://github.com/NousResearch/hermes-agent',
    },
  },
]
