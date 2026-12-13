# Agent notes

## Commands

- `npm run dev` starts Vite on http://localhost:5173 (strict port).
- `npm run build` runs `tsc -b` (strict) then `vite build`.
- `npm test` runs the node tests (`tests/*.test.mjs`) and then vitest (`tests/*.test.tsx`, jsdom).

## Style

- TypeScript/React with single quotes and no semicolons.
- Plain CSS in `src/index.css`, `src/hero.css` and `src/details.css`. No Tailwind, shadcn or lucide.
- OS dark-mode CSS must be scoped `html:not(.light)` so the manual light toggle still wins.
- Pills (`border-radius: 999px`) are only for things you click: hero topic blocks, buttons, links, timeline nodes, the copy chip, the command-palette trigger. Static labels (project stats, `.exp-tag`) are not pills.
- Nothing content-bearing on the home page is smaller than 12px (0.75rem). Raise the size, then adjust the layout around it.
- Longform sections sit inside `BlurFadeDisabled` (App.tsx), so only the hero runs the BlurFade entrance. Do not add new BlurFade fades below the hero.

## Deploy

GitHub Pages via `.github/workflows/deploy.yml` on push to `main`. The workflow only builds; it does not run tests.

## Experience section (`src/components/ExperienceSection.tsx`)

- One role is expanded at a time, and only by click or keyboard. There is no scroll-driven opening.
- The card morph is an animated measured height plus shared `layoutId`s. There is no `AnimatePresence` on the expanded/collapsed swap.
- Photos render only when a story's `photo.src` is set. Add optimized images under `public/experience/` and set `src` and `alt` on the story's `photo` in `experienceItems`.
- The intro preview (`ExperienceTimeline`) lists each story's `bullet` (the original resume sentence); the section shows problem, fix and result.
- The Experience map (`src/components/experience-backdrops/`) is static and always on at 900px and wider. `geometry.ts` builds the contour chains once per width (marching squares, stitched, Chaikin-smoothed); the terrain never reacts to role state and role changes never rebuild or re-render it. It is three stacked canvases: `lines` (drawn in once over 2.4s, then never redrawn), `glow` (a warm copy of the lines, revealed around the focused peak by a CSS radial mask) and `glints` (the travelling lights, the only per-frame canvas, rAF only while on screen). Edge and text masks are CSS on `.experience-backdrop`. Canvas height is the host height plus 600px, so section height changes only reveal more map. Clicking a summit plants a flag (secret `summit`). `localStorage.setItem('expbg-debug', '1')` logs glint frame times.
- Section titles use `HeadingGrowth` (`src/components/HeadingGrowth.tsx`, rules in `headingGrowthEngine.ts`): About Me = `flowers`, Experience = `current`, Projects = `water` (one Minecraft bucket pours a stream that splits into three scripted branches feeding the flow sources; hovering the bucket scoops it, draining the branches), Hobbies = `fireflies`, Contact = `xp` (collecting every orb finds the `levelup` secret). The engine is pure and node-tested; reduced motion shows a settled state (nothing for `current`). Every loop stops off screen, in a hidden tab and under `<main hidden>`.
- "Get in touch" on the upcoming banner scrolls to `#contact` without touching the URL hash. Set `resumeUrl` in `src/content/site.ts` (PDF at `public/resume.pdf`) to show the Résumé row in Contact, the banner link and the palette entry.
- The case-study page is a separate chunk (`src/hooks/caseStudyModule.ts`). `openProject` waits for it before navigating so the view-transition morph still finds the page mounted; it is preloaded on idle and on hovering a Breakdown link.
- Secrets live in `src/hooks/secrets.ts`; the footer count follows `SECRETS.length`.

## Contact, Projects stage, End Poem

- Contact is one hairline-divided `.bento-card.contact-board` (direct email column plus `.contact-channel-row` links). Keep `#contact-heading` focusable and the ids `contact-github`, `contact-linkedin`, `contact-resume`. Clicking the email address copies it; "Send email" is the only action button. The standalone card exports reuse the same channel rows.
- Projects hover is one continuous zoom-out. All backdrops live inside `.projects-backdrop-stage` in `.projects-section-outer` (absolute, scrolls with the page like the Experience map; nothing is portaled or fixed). `ProjectsContinuum` (`data-scale-step` 0 to 3 for Open WebUI, AI Detector, Sun Systems, Hermes) owns the single shared starfield and, for Hermes, draws the constellation links directly between its own stars; Hermes adds only shooting stars. The routing tree and the Sun Systems orbit measure their cards relative to the stage, so they stay beside their cards. There is no glow, rail, HUD, chord line or text on the canvases. Scenes are theme-native (`watchTheme`) and masked left to right; nothing toggles a site-wide theme class. Sun Systems renders both lockups and CSS picks one.
- The End Poem lives in the bottom overscroll: `BottomBounceEffect` (with `enableEndPoem`) places the closing five CC0 Julian Gough lines (`src/content/endPoem.ts`) under the lifted footer. `.bottom-end-poem` is bottom-anchored and as tall as the lift, so the lines travel up 1:1 with the page (no counter-scrolling). Each line blooms word by word out of the golden glow as it crosses the bottom edge (`lineRiseProgress`, `wordFade`, `wordEmergence` in the node-tested `endPoemEngine.ts`). Words are painted by ref in `paint()`. Wheel idle stretches to 280ms while it shows, and deep pulls return slowly. Reaching "Wake up." finds the `endpoem` secret. Reduced motion hides it. There is no modal. Pulling past "Wake up." blooms `.bottom-mega-footer` out of that line (feathered radial light bloom) in a random blue or yellow, rerolled per pull. Pulling deeper, or letting go 45% into the morph, hands the overscroll to real document scroll: a `.bottom-mega-footer-spacer` makes room, the page jumps by the lift, and the footer is then plain content that scrolls natively (no wheel/touch locking; Esc scrolls back up). `footerParallax` drives scroll-relative parallax on the wordmark and info row. The spacer collapses once the footer is well out of view, and the rAF loop stops after the bloom. Tone and open flag are the only React state.
