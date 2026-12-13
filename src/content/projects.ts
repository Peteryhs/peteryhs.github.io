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

export const projectsData: ProjectItem[] = [
  {
    slug: 'openwebui-agentic-tooling',
    name: 'OpenWebUI Agentic Tooling Suite',
    tagline: 'Automatic tool routing and deep search plugins for Open WebUI',
    repo: 'ShaoRou459/OpenWebUI-Agentic-Tooling',
    description:
      'I built two plugins for Open WebUI so users stop picking tools by hand. Auto Tool Selector reads each prompt with recent chat history and routes it to code execution, image generation, vision, or search. Exa Agentic Search adjusts its own search depth for harder questions, and the pair has 1,064+ downloads on the OpenWebUI marketplace.',
    stats: {
      'Combined Downloads': '1,064+',
      Releases: '6',
    },
    statNotes: {
      'Combined Downloads': '767 Auto Tool Selector + 297 Exa Router Search',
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
    tagline: 'AI-text detector built from the Pangram paper on public data',
    repo: 'anaqvi02/we-have-pangram-at-home',
    description:
      'For my first language model training run, I reproduced the Pangram detector using public datasets and a single H100. Each round mines the human essays DeBERTa-v3-large misclassifies as AI and pairs them with their nearest AI neighbor in an index instead of generating fresh mirrors. After three epochs (~90 minutes), it hits 93.4% ROC-AUC on 4,000 unseen essays and 89.0% on RAID models outside its training set.',
    stats: {
      'Unseen Essays': '93.4%',
      'RAID Benchmark': '89.0%',
      'In-Domain Validation': '99.88%',
    },
    statNotes: {
      'Unseen Essays': 'ROC-AUC on 4,000 held-out essays, 2,000 per class',
      'RAID Benchmark': 'Essays from generators it never trained on',
      'In-Domain Validation': 'Held-out split from the same sources it trained on',
    },
    notes:
      'Adversarial attacks drop ROC-AUC by ~8 points and push false positives from 12% to 27% at 80% recall, which is expected without adversarial training.',
    links: {
      github: 'https://github.com/anaqvi02/we-have-pangram-at-home',
    },
  },
  {
    slug: 'sun-systems',
    name: 'Sun Systems',
    tagline: 'Hybrid homelab fleet, home origin + cloud edge',
    repo: 'Peteryhs/Server',
    description:
      'I run 20+ Docker services across a repaired HP laptop at home (Casa) and a Racknerd VPS for family and friends, backed by 13 TB of storage. Light apps like Open WebUI sit behind Cloudflare Tunnels, while heavy photo and file traffic for Immich and Nextcloud passes through a Layer 4 blind proxy with TLS passthrough and CrowdSec so the VPS cannot read the data.',
    stats: {
      Storage: '13 TB',
      Containers: '20+',
      Evolution: '4 Yrs · Build v5',
    },
    statNotes: {
      Storage: '12 TB of it is a single Ultrastar',
      Containers: 'Split between Casa at home and a VPS',
      Evolution: 'Started in 2022 as a lone computer by the desk',
    },
    links: {
      github: 'https://github.com/Peteryhs/Server',
    },
  },
  {
    slug: 'hermes-contributions',
    name: 'Contributions to Hermes Agent',
    tagline: 'Security, reliability, and UI pull requests for Hermes Agent',
    repo: 'NousResearch/hermes-agent',
    description:
      'I shipped four upstream pull requests to Nous Research\u2019s open-source Hermes Agent. One stops secret environment variables from leaking into terminal output across code-execution modes; two fix venv interpreter resolution in the generated desktop launcher; and the fourth aligns the dashboard login screen with the main site.',
    stats: {
      'Pull Requests Upstream': '4',
    },
    statNotes: {
      'Pull Requests Upstream': '1 security, 2 reliability, 1 UI/UX',
    },
    links: {
      github: 'https://github.com/NousResearch/hermes-agent',
    },
  },
]
