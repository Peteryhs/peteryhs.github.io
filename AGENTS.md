# Agent notes

## Commands

- `npm run dev` starts Vite on http://localhost:5173 (strict port).
- `npm run build` runs the tests (`prebuild`), then `tsc -b` (strict), then `vite build`.
- `node --experimental-strip-types scripts/share-images.mjs` redraws the link preview pictures in `public/share/`. `site.png` is the homepage preview: `scripts/site-image.tsx` composes it from the site's own components, with one piece per section. Run it after changing a project's name, tagline or stats, or that pixel art. Set `CHROMIUM_PATH` to use an installed browser.
- `npm test` runs the node tests (`tests/*.test.mjs`) and then vitest (`tests/*.test.tsx`, jsdom).

## Style

- TypeScript/React with single quotes and no semicolons.
- Plain CSS in `src/index.css`, `src/hero.css` and `src/details.css`. No Tailwind, shadcn or lucide.
- OS dark-mode CSS must be scoped `html:not(.light)` so the manual light toggle still wins.
- Pills (`border-radius: 999px`) are only for things you click: hero topic blocks, buttons, links, timeline nodes, the copy chip, the command-palette trigger. Static labels (project stats, `.exp-tag`) are not pills.
- Nothing content-bearing on the home page is smaller than 12px (0.75rem). Raise the size, then adjust the layout around it.
- Longform sections sit inside `BlurFadeDisabled` (App.tsx), so only the hero runs the BlurFade entrance. Do not add new BlurFade fades below the hero.

## Deploy

A push to `main` deploys twice: Cloudflare Workers Builds serves peteryhs.com, and `.github/workflows/deploy.yml` publishes the GitHub Pages copy. They run separately, so the tests are attached to `npm run build` rather than to the workflow.

## Experience section (`src/components/ExperienceSection.tsx`)

- One role is expanded at a time, and only by click or keyboard. There is no scroll-driven opening.
- The card morph is an animated measured height plus shared `layoutId`s. There is no `AnimatePresence` on the expanded/collapsed swap.
- Photos render only when a story's `photo.src` is set. Add optimized images under `public/experience/` and set `src` and `alt` on the story's `photo` in `experienceItems`.
- The intro preview (`ExperienceTimeline`) lists each story's `bullet` (the original resume sentence); the section shows problem, fix and result.
- The Experience map (`src/components/experience-backdrops/`) is static and always on at 900px and wider. `geometry.ts` builds the contour chains once per width (marching squares, stitched, Chaikin-smoothed); the terrain never reacts to role state and role changes never rebuild or re-render it. It is three stacked canvases: `lines` (drawn in once over 2.4s, then never redrawn), `glow` (a warm copy of the lines, revealed around the focused peak by a CSS radial mask) and `glints` (the travelling lights, the only per-frame canvas, rAF only while on screen). Edge and text masks are CSS on `.experience-backdrop`. Canvas height is the host height plus 600px, so section height changes only reveal more map. Clicking a summit plants a flag (secret `summit`). `localStorage.setItem('expbg-debug', '1')` logs glint frame times.
- Section titles use `HeadingGrowth` (`src/components/HeadingGrowth.tsx`, rules in `headingGrowthEngine.ts`): About Me = `flowers`, Experience = `current`, Projects = `water` (one Minecraft bucket pours a stream that splits into three scripted branches feeding the flow sources; hovering the bucket scoops it, draining the branches), Hobbies = `fireflies`, Contact = `xp` (collecting every orb finds the `levelup` secret). The engine is pure and node-tested; reduced motion shows a settled state (nothing for `current`). Every loop stops off screen, in a hidden tab and under `<main hidden>`.
- "Get in touch" on the upcoming banner scrolls to `#contact` without touching the URL hash. Set `resumeUrl` in `src/content/site.ts` (PDF at `public/resume.pdf`) to show the Résumé row in Contact, the banner link and the palette entry.
- Breakdowns live at `/work/<slug>`. `scripts/projectPages.ts` writes `work/<slug>.html` for each project at build time with its own title, description and preview picture. Old `#/work/<slug>` links are rewritten on arrival, and the standalone `file://` export keeps using them.
- The case-study page is a separate chunk (`src/hooks/caseStudyModule.ts`). `openProject` waits for it before navigating so the view-transition morph still finds the page mounted; it is preloaded on idle and on hovering a Breakdown link.
- Secrets live in `src/hooks/secrets.ts`; the footer count follows `SECRETS.length`. `gooseReward` dresses the footer goose: scarf at `SCARF_AT`, crown at `CROWN_AT` (everything except the three details that need a wide screen or mouse, so phones can earn it), royal honks and a gold gem for all of them. A new secret that phones cannot reach must raise `DESKTOP_ONLY`.

## Living details

- The site controls float only above 1120px, where the margin beside the 58rem column has room. Below that they sit in the page.
- From 861px to 1400px the Minecraft card narrows so the mountain beside it stays uncovered.
- Folder pictures are WebP and load on hover, focus or open. Keep new ones at about 800px wide.
- Looping CSS animations use `useOffscreenPause`, which pauses them out of view. Do the same for any new loop. `.bottom-bounce-wrapper` on the home page has `contain: layout paint`; without it every frame of the poem repaints the whole page. The poem code only measures while its section is within a screen of the viewport.

- `src/hooks/waterlooWeather.ts` is the only weather fetch (Open-Meteo, cached 30 minutes). About, the goose, the Minecraft mountain and the ending all read `useWaterlooWeather()`. `snowy` is also true when snow is lying on the ground. `localStorage.setItem('weather-debug', 'snow')` (or `rain`, `fog`, `wind`, `clear`, `dusk`) previews a mood after a reload.
- `WeatherFall` is CSS only, runs only on screen, and keeps clear of the End Poem text.
- `usePeterClock()` drives both the contact clock and the cabin: both windows lit while awake, one after 23:00, dark with Z smoke from 00:00 to 07:00.
- Every third honk the goose takes the custom cursor dot (`cursorHeist.ts`). The system cursor shows meanwhile. Clicking the goose, waiting about 4 seconds, or unmounting returns it. It never happens on touch or with reduced motion.
- The Sony in `CameraGearDock` prints `src/content/photos.ts` in order as draggable Polaroids (three at most). The Photos folder shows the first three of the same list.

## Contact, Projects stage, End Poem

- Contact is one hairline-divided `.bento-card.contact-board` (direct email column plus `.contact-channel-row` links). Keep `#contact-heading` focusable and the ids `contact-github`, `contact-linkedin`, `contact-resume`. Clicking the email address copies it; "Send email" is the only action button. The standalone card exports reuse the same channel rows.
- Projects hover is one continuous zoom-out. All backdrops live inside `.projects-backdrop-stage` in `.projects-section-outer` (absolute, scrolls with the page like the Experience map; nothing is portaled or fixed). `ProjectsContinuum` (`data-scale-step` 0 to 3 for Open WebUI, AI Detector, Sun Systems, Hermes) owns the single shared starfield and, for Hermes, draws the constellation links directly between its own stars; Hermes adds only shooting stars. The routing tree and the Sun Systems orbit measure their cards relative to the stage, so they stay beside their cards. There is no glow, rail, HUD, chord line or text on the canvases. Scenes are theme-native (`watchTheme`) and masked left to right; nothing toggles a site-wide theme class. Sun Systems renders both lockups and CSS picks one.
- On the home page, `BottomBounceEffect` renders the closing five CC0 Julian Gough lines (`src/content/endPoem.ts`) and the closing footer in normal document flow. Keep scrolling native and reversible. Words overlap in one wave (`WORD_SCROLL_PX` is the pace; `wordFade` ends exactly on the last word). Section scroll offsets are set on each `.longform-section`; do not put a per-frame CSS variable on the wrapper, it restyles the whole page. The poem is held shut by a steady force (`poemElastic.ts`): pulling in reveals words, holding keeps them, and letting go sinks the page back to the copyright line. Reaching “Wake up.” opens it until the reader scrolls back up past `KEEP_OPEN`. The page is pinned there, so native scrolling keeps running and only the drawn position changes; `scrollTo` is used only to correct the scroll position while that is invisible. `pullDistance` sets how far a pull is (about one screen on touch), and the track height follows it. Listeners stay passive; never add `preventDefault`. Keyboard, links and the scrollbar are never pulled back. The footer and PETERYHS wordmark do not recoil. The passive scroll listener eases only the visuals and stops requesting frames at rest. A sticky golden glow sits behind the words at the viewport edge, grows from a spark to full width as the poem is read, and fades into `EndLandscape`. `lineRiseProgress`, `wordFade`, `wordEmergence` and `footerParallax` live in the node-tested `endPoemEngine.ts`. The first reveal finds `bounce` and reaching “Wake up.” finds `endpoem`. The blue or yellow palette stays fixed for the visit. Esc returns to the original site footer, and Back to top returns focus to the intro. Reduced motion hides the ending. Case studies keep their own whole-page overscroll in `usePlainBounce.ts`.
