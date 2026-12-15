import { detectorAuc } from './projects'

/**
 * Long-form case study content, one entry per project slug.
 * Written from each repo's README; images were copied from the repos into
 * public/case/<slug>/ (converted to webp, transparent ones flattened).
 *
 * A section is a heading plus blocks. Text-like blocks sit in the right-hand
 * column; visual blocks (`wide`) span the full width under the heading.
 */

export interface Figure {
  src: string
  alt: string
  caption?: string
  width: number
  height: number
  /** Background the image was flattened onto, so the frame matches it. */
  tone?: 'light' | 'dark'
  /** Cap the display width for tall charts. */
  size?: 'narrow'
}

export type CaseBlock =
  | { kind: 'text'; paragraphs: string[] }
  /** "- Bold (muted)" list, the same voice as the About card. */
  | { kind: 'list'; items: { title: string; text: string }[] }
  | { kind: 'timeline'; items: { when: string; title: string; text?: string }[] }
  | {
      kind: 'hardware'
      items: { name: string; role: string; icon: 'laptop' | 'vps' | 'drive'; specs: string[] }[]
    }
  | {
      kind: 'services'
      hosts: Record<string, string>
      items: { name: string; text: string; host: string; inHouse?: boolean; href?: string }[]
    }
  | {
      kind: 'routes'
      items: { tag: string; title: string; nodes: { label: string; detail?: string }[]; links: string[]; note: string }[]
    }
  | { kind: 'steps'; loop?: string; items: { title: string; text: string; file?: string }[] }
  | { kind: 'split'; groups: { label: string; items: string[] }[] }
  | { kind: 'metrics'; items: { display: string; fraction: number; label: string; note?: string }[] }
  | { kind: 'router'; stages: { label: string; note?: string }[]; branches: { name: string; icon: 'code' | 'image' | 'search' }[] }
  | {
      kind: 'counters'
      total: { value: number; label: string }
      parts: { value: number; label: string; href?: string }[]
      releases: { value: number; label: string }
    }
  | { kind: 'figure'; figure: Figure }
  | { kind: 'figureTabs'; items: (Figure & { label: string })[] }
  | { kind: 'rows'; items: { tag: string; title: string; href: string; meta: string }[] }
  | { kind: 'hardNegatives'; caption: string }
  | { kind: 'chart'; views: ChartView[] }
  | { kind: 'crowdsec' }
  /** Small multiples: one short line per metric across training rounds. */
  | { kind: 'trend'; xLabels: string[]; caption: string; panels: TrendPanel[] }

export interface TrendPanel {
  label: string
  tone: 'a' | 'b' | 'muted'
  /** Values per x label; formatted with `format`. */
  values: number[]
  format: 'loss' | 'pct' | 'k'
  /** A second, dashed series drawn on the same scale. */
  secondary?: { label: string; values: number[] }
  /** Fixed y range; defaults to the data's own range. */
  range?: [number, number]
}

export interface ChartView {
  label: string
  note: string
  /** bars: one bar per series on a 0-100 axis. stack: series split one row (counts). */
  mode: 'bars' | 'stack'
  series: { name: string; tone: 'a' | 'b' | 'muted' }[]
  rows: { label: string; values: number[]; lowerBetter?: boolean; decimals?: number }[]
}

export interface CaseSection {
  heading: string
  blocks: CaseBlock[]
}

export interface CaseStudy {
  /** Optional cover image shown between the header and the lede. */
  cover?: Figure
  /** A live, interactive cover drawn in place of an image. */
  hero?: { kind: 'hardNegatives'; caption: string }
  sections: CaseSection[]
}

export const WIDE_BLOCKS = new Set<CaseBlock['kind']>([
  'hardware',
  'routes',
  'steps',
  'metrics',
  'router',
  'figure',
  'figureTabs',
  'split',
  'rows',
  'counters',
  'hardNegatives',
  'chart',
  'crowdsec',
  'trend',
])

export const caseStudies: Record<string, CaseStudy> = {
  'openwebui-agentic-tooling': {
    sections: [
      {
        heading: 'What it does',
        blocks: [
          {
            kind: 'text',
            paragraphs: [
              'Auto Tool Selector uses the latest prompt and recent chat history to pick a tool. When it chooses search, Exa Router Search can run several rounds of research, adjusting the search parameters as it goes.',
            ],
          },
        ],
      },
      {
        heading: 'Routing',
        blocks: [
          {
            kind: 'router',
            stages: [
              { label: 'User request', note: 'plus the previous 3 turns' },
              { label: 'Image analysis' },
              { label: 'Helper model decides' },
            ],
            branches: [
              { name: 'Code interpreter', icon: 'code' },
              { name: 'Image generation', icon: 'image' },
              { name: 'Exa Router Search', icon: 'search' },
            ],
          },
        ],
      },
      {
        heading: 'Adoption',
        blocks: [
          {
            kind: 'text',
            paragraphs: ['Both plugins are available on the Open WebUI marketplace.'],
          },
          {
            kind: 'counters',
            total: { value: 1064, label: 'Combined downloads' },
            parts: [
              { value: 767, label: 'Auto Tool Selector', href: 'https://openwebui.com/posts/auto_tool_selecter_add9aede' },
              { value: 297, label: 'Exa Router Search', href: 'https://openwebui.com/t/sdjfhsud/exa_router_search' },
            ],
            releases: { value: 6, label: 'Releases' },
          },
        ],
      },
    ],
  },

  'ai-detector': {
    sections: [
      {
        heading: 'Data',
        blocks: [
          {
            kind: 'text',
            paragraphs: [
              'The detector follows the Pangram technical report, rebuilt from public data only. Filters drop code and templated documents, keep 200 to 5,000-word texts with real paragraph structure, and apply stricter rules to chat-sourced data. A four-phase balancing pipeline measures how much of each source survives filtering and sets download quotas so the final set stays balanced.',
            ],
          },
          {
            kind: 'split',
            groups: [
              { label: 'Human writing', items: ['FineWeb-Edu', 'IvyPanda', 'PERSUADE'] },
              { label: 'AI writing', items: ['Cosmopedia', 'LMSYS', 'Kaggle AI Essays'] },
            ],
          },
        ],
      },
      {
        heading: 'Pipeline',
        blocks: [
          {
            kind: 'figure',
            figure: {
              src: `${import.meta.env.BASE_URL}case/ai-detector/pipeline.webp`,
              alt: 'Training pipeline diagram',
              caption: 'The training pipeline, from the repo.',
              width: 1100,
              height: 661,
              tone: 'light',
            },
          },
        ],
      },
      {
        heading: 'Hard negatives',
        blocks: [
          {
            kind: 'text',
            paragraphs: [
              'Each round, the model scans held-out human essays and picks the ones it most wants to call AI. Each of those hard negatives is paired with its nearest AI neighbour from the index instead of generating a fresh AI mirror, which keeps the cost down. The best model trained for 3 epochs, roughly 90 minutes on a single H100.',
            ],
          },
          {
            kind: 'hardNegatives',
            caption:
              'Each round mines the human essays the model mistakes for AI (blue) and threads each one to its nearest AI neighbour from the index (orange). Illustrative layout.',
          },
          {
            kind: 'steps',
            loop: 'Repeat · ~100k new pairs per round',
            items: [
              { title: 'Train', text: 'Fit DeBERTa-v3-large on the current set.' },
              { title: 'Validate', text: 'Score the validation split.' },
              { title: 'Mine', text: 'Find the human essays it mistakes for AI.' },
              { title: 'Pair', text: 'Retrieve their nearest AI mirrors and add the pairs.' },
            ],
          },
          {
            kind: 'trend',
            xLabels: ['Epoch 0', 'Epoch 1', 'Epoch 2'],
            caption: 'Loss falls while the dataset grows with every mining round.',
            panels: [
              { label: 'Train loss', tone: 'a', values: [0.042, 0.009, 0.003], format: 'loss', range: [0, 0.045] },
              { label: 'Validation loss', tone: 'b', values: [0.015, 0.0075, 0.0067], format: 'loss', range: [0, 0.045] },
              { label: 'Validation accuracy', tone: 'b', values: [99.69, 99.86, 99.87], format: 'pct', range: [99.6, 99.9] },
              {
                label: 'Training set',
                tone: 'muted',
                values: [100000, 200000, 300000],
                format: 'k',
                range: [0, 300000],
                secondary: { label: 'mined', values: [0, 100000, 200000] },
              },
            ],
          },
        ],
      },
      {
        heading: 'Results',
        blocks: [
          {
            kind: 'chart',
            views: [
              {
                label: 'Overview',
                note: 'Headline scores, from training data to text the model never saw.',
                mode: 'bars',
                series: [{ name: 'Score', tone: 'b' }],
                rows: [
                  { label: 'In-domain validation', values: [99.88], decimals: 2 },
                  { label: 'ROC-AUC, unseen essays', values: [detectorAuc.essays] },
                  { label: 'ROC-AUC, RAID clean', values: [detectorAuc.clean] },
                  { label: 'ROC-AUC, RAID attacked', values: [detectorAuc.attacked] },
                ],
              },
              {
                label: 'Essays',
                note: '4,000 held-out essays, 2,000 per class.',
                mode: 'bars',
                series: [{ name: 'Essay benchmark', tone: 'b' }],
                rows: [
                  { label: 'Accuracy', values: [85.4] },
                  { label: 'Precision', values: [87.3] },
                  { label: 'Recall', values: [83.0] },
                  { label: 'F1 score', values: [85.1] },
                  { label: 'ROC-AUC', values: [detectorAuc.essays] },
                  { label: 'False positive rate', values: [12.1], lowerBetter: true },
                ],
              },
              {
                label: 'Confusion',
                note: 'Where the 4,000 essays landed. 3,417 called correctly.',
                mode: 'stack',
                series: [
                  { name: 'Predicted human', tone: 'a' },
                  { name: 'Predicted AI', tone: 'b' },
                ],
                rows: [
                  { label: 'Actually human', values: [1758, 242] },
                  { label: 'Actually AI', values: [341, 1659] },
                ],
              },
              {
                label: 'RAID',
                note: 'RAID essays from generators it never trained on, clean and with adversarial attacks.',
                mode: 'bars',
                series: [
                  { name: 'Clean', tone: 'a' },
                  { name: 'With attacks', tone: 'b' },
                ],
                rows: [
                  { label: 'Accuracy', values: [84.1, 76.4] },
                  { label: 'Precision', values: [87.2, 74.7] },
                  { label: 'Recall', values: [80.0, 80.0] },
                  { label: 'F1 score', values: [83.5, 77.3] },
                  { label: 'ROC-AUC', values: [detectorAuc.clean, detectorAuc.attacked] },
                ],
              },
              {
                label: 'vs Pangram',
                note: 'Pangram\u2019s reported numbers (1,992 essays per class) against ours (2,000). Different test sets, so read it as a ballpark.',
                mode: 'bars',
                series: [
                  { name: 'Pangram', tone: 'muted' },
                  { name: 'Ours', tone: 'b' },
                ],
                rows: [
                  { label: 'Recall', values: [97.5, 83.0] },
                  { label: 'False positive rate', values: [0.1, 12.1], lowerBetter: true },
                ],
              },
            ],
          },
        ],
      },
    ],
  },

  'sun-systems': {
    sections: [
      {
        heading: 'Architecture',
        blocks: [
          {
            kind: 'text',
            paragraphs: [
              'Two machines share the work. Casa runs the compute-heavy services at home, next to the main storage drive. A RackNerd VPS runs the lighter ones and doubles as Casa\'s public gateway. Everything runs in Docker and is managed through Cockpit.',
            ],
          },
          {
            kind: 'hardware',
            items: [
              { name: 'Casa', role: 'Home origin', icon: 'laptop', specs: ['Repaired HP ENVY', 'i5 10th gen', '8 GB RAM', 'Zorin OS 17'] },
              { name: 'RackNerd', role: 'Cloud edge', icon: 'vps', specs: ['2-core AMD', '2.5 GB RAM', '40 GB SSD', 'Ubuntu'] },
              { name: 'Ultrastar', role: 'Main storage', icon: 'drive', specs: ['12 TB', 'USB-A bridge', 'Immich + Nextcloud data'] },
            ],
          },
        ],
      },
      {
        heading: 'What it hosts',
        blocks: [
          {
            kind: 'services',
            hosts: { casa: 'Casa', vps: 'VPS' },
            items: [
              { name: 'Nextcloud', text: 'files, notes and office editing', host: 'casa' },
              { name: 'Immich', text: 'photo library with ML search', host: 'casa' },
              { name: 'Vaultwarden', text: 'password manager', host: 'casa' },
              { name: 'Memos', text: 'notes', host: 'casa' },
              { name: 'Obsidian LiveSync', text: 'note sync across devices', host: 'casa' },
              { name: 'Open WebUI', text: 'self-hosted AI chat', host: 'vps' },
              { name: 'New API', text: 'LLM API routing and usage', host: 'vps' },
              { name: 'Uptime Kuma', text: 'uptime monitoring', host: 'vps' },
              { name: 'Vigyl', text: 'LCD status display beside Casa', host: 'casa', inHouse: true, href: 'https://github.com/Peteryhs/Vigyl' },
              { name: 'Memos MCP', text: 'gives AI agents access to Memos', host: 'vps', inHouse: true, href: 'https://github.com/ShaoRou459/memos-mcp' },
              { name: 'CockpitAgent', text: 'AI agent for server management', host: 'vps', inHouse: true, href: 'https://github.com/ShaoRou459/CockpitAgent' },
            ],
          },
        ],
      },
      {
        heading: 'Three ways in',
        blocks: [
          {
            kind: 'text',
            paragraphs: [
              'Cloudflare Tunnels are the easy path, but they cap transfers at 100 MB, which rules out Nextcloud and Immich. Those go through a custom Layer 4 blind proxy on the VPS instead, with TLS passed straight through to Casa, so even the VPS provider can\'t read the traffic.',
            ],
          },
          {
            kind: 'routes',
            items: [
              {
                tag: 'A',
                title: 'Blind proxy',
                nodes: [{ label: 'Public web' }, { label: 'VPS', detail: 'Layer 4 blind proxy' }, { label: 'Caddy on Casa', detail: 'TLS ends here' }, { label: 'Immich · Nextcloud' }],
                links: ['request', 'TLS passthrough', ''],
                note: 'Data-heavy services. Only Casa can read the traffic.',
              },
              {
                tag: 'B',
                title: 'Tunnel to Casa',
                nodes: [{ label: 'Public web' }, { label: 'Cloudflare edge' }, { label: 'Casa', detail: 'Memos · Obsidian LiveSync' }],
                links: ['request', 'tunnel'],
                note: 'Light, text-heavy services straight from the origin.',
              },
              {
                tag: 'C',
                title: 'Tunnel to VPS',
                nodes: [{ label: 'Public web' }, { label: 'Cloudflare edge' }, { label: 'VPS', detail: 'Open WebUI · New API' }],
                links: ['request', 'tunnel'],
                note: 'The lightweight services hosted on the edge.',
              },
            ],
          },
          {
            kind: 'figure',
            figure: {
              src: `${import.meta.env.BASE_URL}case/sun-systems/network-topology.webp`,
              alt: 'Sun Systems network topology',
              caption: 'Network topology. Orange is Cloudflare tunnels, purple is CrowdSec, red is blocked threats, grey is the Tailscale overlay.',
              width: 1800,
              height: 977,
              tone: 'light',
            },
          },
        ],
      },
      {
        heading: 'Security',
        blocks: [
          {
            kind: 'text',
            paragraphs: [
              'CrowdSec guards the blind proxy path, so the services holding the most precious data stay safe without Cloudflare in front. Cloudflare Access adds an email check in front of the Vaultwarden admin panel.',
            ],
          },
          { kind: 'crowdsec' },
        ],
      },
      {
        heading: 'How the homelab grew',
        blocks: [
          {
            kind: 'timeline',
            items: [
              { when: '2022', title: 'A lone computer by the desk' },
              { when: '2024', title: 'Edge and a fresh start', text: 'Added the VPS, rebuilt Casa on Zorin OS 17, moved to fibre.' },
              { when: '2025', title: 'Storage expansion', text: 'Added the 12 TB Ultrastar.' },
              { when: '2026', title: 'Blind proxy gateway', text: 'Plus a Watchtower and Cockpit refresh.' },
              { when: 'Next', title: 'RAID-Z', text: 'Add disk redundancy so a drive failure doesn’t take the storage pool offline.' },
            ],
          },
        ],
      },
    ],
  },

  'hermes-contributions': {
    sections: [
      {
        heading: 'Focus',
        blocks: [
          {
            kind: 'text',
            paragraphs: [
              'Hermes Agent is Nous Research\'s open-source agent framework. My pull requests stick to three areas: keeping secrets safe, making the desktop app reliable, and polishing the interface.',
            ],
          },
        ],
      },
      {
        heading: 'Pull requests',
        blocks: [
          {
            kind: 'rows',
            items: [
              { tag: 'Security', title: 'Redact known Hermes secret env vars regardless of code_file mode', href: 'https://github.com/NousResearch/hermes-agent/pull/61352', meta: '#61352' },
              { tag: 'Reliability', title: 'Pin the venv interpreter in the generated launcher entry', href: 'https://github.com/NousResearch/hermes-agent/pull/83358', meta: '#83358' },
              { tag: 'Reliability', title: 'Don\'t resolve the venv interpreter in the launcher entry', href: 'https://github.com/NousResearch/hermes-agent/pull/94311', meta: '#94311' },
              { tag: 'UI/UX', title: 'Align the dashboard /login page with the Hermes landing page', href: 'https://github.com/NousResearch/hermes-agent/pull/96580', meta: '#96580' },
            ],
          },
        ],
      },
    ],
  },
}
