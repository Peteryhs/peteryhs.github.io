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
- The Experience backdrop (`src/components/experience-backdrops/`) is always on at 900px and wider: a static contour map (`contour.ts`) with light glints travelling along the lines. Terrain does not drift; geometry (marching squares, stitched and Chaikin-smoothed chains) is cached and rebuilt only when size, anchor positions or peak heights change. The lines draw in once on first view. Glints do not run under reduced motion.
- Section titles use `HeadingGrowth` (`src/components/HeadingGrowth.tsx`, rules in `headingGrowthEngine.ts`): About Me = `flowers`, Experience = `current`, Projects = `sand`, Hobbies = `fireflies`. The engine is pure and node-tested; reduced motion shows a settled state (nothing for `current`).
