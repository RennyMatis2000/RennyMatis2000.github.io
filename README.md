# Renny Matis portfolio

## Standalone HTML file

`npm run build:html` builds the whole site into one file, `dist/Renny-Matis-Portfolio.html`, with its scripts, styles, fonts, images and resume PDF inlined. Double-click the file to open it. It needs JavaScript and works offline, apart from external links and embedded videos. After `npm ci`, run `npm run build:html`, then `npm run verify:html` and `npm run test:html`.

`npm run verify:html` compares the file with the 21 December 2026 build (1,961,083 bytes, SHA-256 `0a4f86a38c56c8d817a2d436b10a2a9f9767d011124813de2143a45633b4e07d`). Any intended change alters the hash, and so does a fresh `npm run build`, because the resume PDF records the time it was printed. After a change the tests are the check. `npm run test:html` opens the file in Chromium (install it once with `npx playwright install chromium`) and checks the cover, project pages, Skills filters, navigation, theme, the PDF and swiping in a phone-sized viewport. The hosted site's browser tests live in `e2e/`.

### Where to edit

- `src/preview.tsx` mounts the same React page as the hosted site and routes project pages through `#case/<slug>`. `app/page.tsx`, `features/`, `shell/`, `ui/`, `styles/`, `motion/` and `content/` are shared with the hosted site, so edit them there.
- `vite.config.mjs` rewrites routes and asset references for the single file, and `scripts/build-html.mjs` runs Vite and inlines its output. If a component changes how it writes project paths or asset URLs, check the matching rewrite in the Vite config.
- `public/` holds the images, icons and fonts with their licences, and `src/fonts.json` holds the font declarations. `npm run build` builds the resume PDF into `public/`, where Git ignores it; the standalone build inlines whichever PDF is there.

## Hosted website

This repository holds a static single-page portfolio for a graduate software developer in Brisbane. It follows the visitor's light or dark theme with a toggle in the bar and phone menu, works on desktop and phone screens, and remains readable without JavaScript.

## Page and sections

The site centers on one natively scrolling page (`/`) with five sections under a sticky navy bar and above a navy footer, plus a static detail page (`/projects/<slug>/`) for every project. The bar links to each section, the theme toggle and the resume PDF. On narrow screens with JavaScript enabled, the bar collapses into a Menu button that opens a sheet with the same links. Links that leave the page end in a small arrow: ↗ for LinkedIn, GitHub, the resume and a project's code, → for a project page, and ← before Back to projects. **Explore my work** ends in ↓, since it moves down the page to Projects. Other in-page links and buttons that act in place have none. A "Page not found" page (`404.html`) carries the same bar and footer, and the legacy paths `/about/` and `/contact/` redirect to their sections.

- **Intro** (`/#intro`) shows the name, claim, citizenship, location, availability and four contact links. Degree and Stack lead to Background and Skills. On a wide desktop the cover and the Projects opening share one scene: the drawing and the ink wash behind Projects stay pinned under the bar while the page scrolls as usual. A small scroll down or **Explore my work** fades the drawing out as it zooms onto the wash, and a small scroll up from Projects brings it back. When a wheel, key or swipe stops part-way across, one smooth scroll finishes on the screen the picture already shows. Nothing locks the page, so a longer scroll carries on into the chapters. The strip along the bottom gives each project's headline figure, what it counts, its name, kind and year. Each name opens Projects with that project in the middle. Section links, Back and large jumps keep their usual behaviour. Short windows, 200% text, reduced motion, forced colours and browsers without scripting scroll without the pinned scene. Phones and tablets keep the navy cover with the picture centred at its top, the text below it, and leave out the strip.
- **Projects** (`/#projects`) opens on the ink wash with a short introduction and a swipeable index. Each card pairs a question and result with a screenshot and links to its case study. Previous and Next, arrow keys, a swipe, a horizontal trackpad gesture or a click on a side card move the row one project at a time. It loops both ways. Wide screens show turned neighbours, tablets show a glimpse of the next card and phones show one card. Reduced motion removes the glide. Without JavaScript the row scrolls sideways natively.
- **Project chapters** follow the index in the same order. The role, question, outcome and uncropped screenshot sit together, alternating sides on wide screens. On roomy desktops the panel stays below the bar for an extra viewport as the workflow advances one stage at a time. On smaller screens the steps form an ordered list. **Read project details** comes first, followed by the GitHub link or Private repository notice. When a video is available, the outlined **View demonstration** pill follows the repository and opens `/projects/<slug>/#demonstration` in the same tab.
- **Project detail pages** (`/projects/<slug>/`) pair The problem with What it solved. Projects with a video, such as Breakout Bubble, include a **Demonstration** section with a lazy-loaded 16:9 player just before Results in numbers. What I built, the full stack and an expandable How it works walkthrough sit above the screenshot. Known limitations appears where documented. The top and bottom rows put Back to projects on the left and the repository link or private notice on the right. Each static page shares the bar, footer and themes and has its own metadata and Open Graph preview (`/og/<slug>.png`).
- **Skills** (`/#skills`) opens with a statement followed by a short stagger of categories and tools. It pairs six illustrated category buttons with a project selector. Choosing a category shows its skills above the matching projects. Each project links to its case study and lists the tools used. Professional skills appear separately. Select the active category again or choose Show all to restore every stack. The board reserves enough space for the full project list so filtering keeps Background and Contact in place. Without JavaScript the full project list and skill groups remain readable.
- **Background** (`/#background`) follows the move from HR, hospitality and property management into IT. Education lists the QUT and UQ degrees with GPA and commendations, and Roles lists the jobs newest first. The two sit side by side on wide screens and stack on narrow ones.
- **Contact** (`/#contact`) invites teams hiring graduate software developers to get in touch. It includes availability, a linked email address, Copy when scripting is available, and direct Email and LinkedIn links. The floating Email and Resume shortcuts disappear as Contact enters view. The footer keeps the navigation, contact links and copyright.

## Stack

- **Framework:** Next.js 16 (App Router, static export to `out/`) and React 19.
- **Language:** TypeScript 6 in strict mode (`noUncheckedIndexedAccess` enabled; pure motion engine compiled without the DOM lib).
- **Styling:** CSS Modules and CSS custom properties (`--ref-*` raw tokens and light/dark `--sys-*` roles), with `@media (forced-colors: active)` support and harmonised tactile micro-interactions gated under fine-pointer and motion preferences.
- **Fonts** include Schibsted Grotesk for page text, headings and the Intro stories, Newsreader Italic for the Intro claim, and Newsreader upright 500 with Public Sans for projects. `next/font` downloads and self-hosts them at build time. See `CREDITS.md` for licences.
- **Resume** generation uses `npm run build:resume` to print the two-page software resume for the site. Run `npm run build:resume -- --variant=data` or `npm run build:resume -- --variant=systems` to print a local copy for those roles in `dist/resumes/`. All three use the same project and employment records in `content/`.
- **Tests:** Vitest, Testing Library and fast-check for unit and property tests; Playwright and axe-core for browser and accessibility journeys in Chromium and WebKit; Lighthouse CI for performance and accessibility budgets.
- **Code checks:** ESLint (with import boundary rules), stylelint, Prettier, secretlint, and custom scripts checking comments, privacy, commit identity, commit history, dependencies and workflow pinning.
- **CI and hosting:** GitHub Actions runs all checks, builds and tests on every pull request and push; Dependabot checks npm and GitHub Actions updates weekly; GitHub Pages hosts the exported site.

## Architecture

```mermaid
flowchart LR
  subgraph repo[Repo]
    content[content/<br>typed modules,<br>section list]
    resume[scripts/build-resume.ts]
    next[next build<br>static export]
  end
  subgraph ci[GitHub Actions]
    checks[types, lint, check scripts,<br>unit, e2e + axe, Lighthouse]
    deploy[deploy job<br>only when public]
  end
  content --> resume -->|Playwright prints| pdf[public/Renny_Matis_Resume.pdf]
  content --> next
  pdf --> next
  next --> out[out/<br>index.html, projects/slug/,<br>about/, contact/, 404.html, PDF, images]
  out --> checks --> deploy --> pages[GitHub Pages CDN]
  pages --> browser
  subgraph browser[Visitor's browser]
    html[full HTML<br>every section and detail page] --> css[CSS: static figures,<br>bands, sticky bar]
    css --> hydrate[React hydrates client leaves:<br>Story, SectionLink, ProjectRow,<br>TopBarClient, RevealSection, SkillsFilterGrid, DockFrame]
    hydrate --> hooks[useScrollFocus: aria-current<br>useReveal: heading wipes and Skills<br>usePinnedSteps: project panels<br>useDockVisibility: contact shortcuts<br>phone menu, Skills filter controls]
  end
```

`ProjectRow` turns a native scroll snap list into the hopping row: `features/projects/hop.ts` holds its pure geometry and timing, and the component wires gestures, Previous and Next, the rolling count and name, and browser Back restoration of the current project. Each section opens with a small label matching its bar link above a statement heading, which wipes on once at entry. CSS view timelines lift screenshot tiles where supported.

`Story` wraps server-rendered content. It keeps keyboard focus clear of the top bar through `useFocusClearance` and pins the project chapters through `usePinnedSteps`, passing each hook the page's selectors. The contact feature's `DockFrame` drives the floating pill through `useDockVisibility`. `usePinnedSteps` and `useDockVisibility` share `followFrames`, keeping one pending animation frame per hook and taking fresh measurements after ResizeObserver, window resize, page show and media query changes. Pinning happens only when the panel fits, and both hooks read native scroll position without intercepting input.

All copy, links, projects, roles, skills, education and referees live in typed modules under `content/`, shared by the site and the resume PDF so they cannot drift apart. Server components render the static content and pass minimal props to client leaves (`TopBar` -> `TopBarClient`, `Section` -> `RevealSection`, `Skills` -> `SkillsFilterGrid`, `ContactDock` -> `DockFrame`). Folder import boundaries are enforced by ESLint, with every folder imported through its `index.ts`:

- `app/` — Next.js routes (`/` home page, `/projects/[slug]/` static detail pages, redirect pages, 404), root layout, font loading and metadata.
- `features/` — one folder per section (`intro` with the cover picture and figure strip, `projects` with the row, project chapters, `ProjectShot` and detail views, `skills`, `background`, `contact`) plus `resume` for the PDF layout.
- `shell/` — page frame (`SkipLink`, `TopBar` / `TopBarClient`, `Story`, `Section` / `RevealSection`, `Footer`, theme persistence).
- `motion/engine/` — pure TypeScript focus and progress functions (`focusLine`, `currentItem`, `pinProgress`, `stepIndex`) with no DOM or timers.
- `motion/react/` — React hooks for scroll focus, keyboard clearance, intersection reveals, sticky progress and the floating contact links' visibility.
- `content/` — typed data modules and content validation tests.
- `ui/` — stateless presentational components (`SectionHeading`, `ContactButtonLink`, `IconLink`, `Fact`, icons).
- `styles/` — design tokens (`tokens.css`) and global styles (`globals.css`).
- `scripts/` — resume builder, Open Graph image capture, local static server (`serve.ts`) and repository check scripts.
- `e2e/` — Playwright journeys and axe accessibility checks run against the built `out/` directory.
- `public/` — project screenshots (full and 640 px compact WebP), social marks, Open Graph images (`og.png` and `og/<slug>.png`), favicon and generated resume PDF.

## Running locally

Requires Node.js `^22.22.2 || ^24.15.0 || >=26.0.0`. Install Playwright's Chromium and WebKit browsers once per machine with `npx playwright install chromium webkit` (add `--with-deps` on Linux).

Install dependencies, build the resume PDF and static export into `out/`, and serve `out/` locally at `http://127.0.0.1:4173/`:

```sh
npm ci --engine-strict
npm run build
node scripts/serve.ts
```

`scripts/serve.ts` matches GitHub Pages routing: directory paths serve their `index.html`, missing trailing slashes redirect, and unknown paths return `404.html` with status 404. Set `PORT` or pass a directory and port (`node scripts/serve.ts out 4180`) to use another port.

## Testing

Run the full verification suite against the built site:

```sh
npm run typecheck
npm run lint
npm run check
npm test
npm run check:built
npm run e2e
npm run lhci
```

- `npm run typecheck` runs `next typegen`, strict TypeScript checks, and the DOM-free engine typecheck.
- `npm run lint` runs ESLint, stylelint and Prettier checks.
- `npm run check` runs the repository comment, privacy, commit identity, commit history, dependency, secret and workflow checks.
- `npm test` runs Vitest unit and property tests.
- `npm run check:built` scans built HTML, RSC text, CSS and SVG in `out/` for phone numbers or disallowed email addresses.
- `npm run e2e` runs Playwright journeys and axe accessibility checks against `out/` in Chromium and WebKit.
- `npm run lhci` runs Lighthouse CI against `/` for mobile and desktop using Playwright's Chromium by default; set `CHROME_PATH` only to override the browser binary (for example, to Playwright's headless shell).

`npm run verify` runs the entire sequence, including `npm run build`, in CI's order.

## Deployment

GitHub Actions (`.github/workflows/ci.yml`) runs the full verification job on every pull request and push using pinned action SHAs and read-only permissions. When a push to `main` passes verification in a public repository, the workflow uploads `out/` as a Pages artifact and the `deploy` job publishes it to GitHub Pages. Private repositories run verification only and never deploy.

## Adding a project

Projects are data-driven; no component, layout or test assumes a fixed project count. To add a project:

1. Add a full-size WebP screenshot under `public/projects/` and a 640 px wide compact copy with the same filename under `public/projects/compact/`.
2. Append a typed `Project` object to `projects` in `content/projects.ts` with a unique `slug`, `title`, `category`, `year`, `team`, `image` (whose `width` and `height` match the WebP file headers), `sector` (from `sectors` in `content/types.ts`), a brief `cardQuestion`, descriptive `figureCaption`, one-sentence `problem`, two- or three-sentence `purpose`, a concise first-person `ownership` paragraph, four `stages`, three or four `built` bullets, two or three sourced `facts`, `solved` summary, optional documented `limitations`, a sourced `outcome`, non-empty `stack`, and `repo` (`url` and `visibility`). Both `repo.url` and every fact's and outcome's `source` must be under the profile's GitHub URL.
3. Run `npm run build`, capture `public/og.png` and `public/og/<slug>.png` with `scripts/capture-og.ts`, and run `npm run verify` to check types, content rules, built output, browser journeys and Lighthouse budgets.

Write the public contribution summary in `ownership`. Keep `purpose` and `built` as reference material. The cover's figure strip, the Projects row, project chapters, `/projects/<slug>/` detail pages and Skills stack grid update automatically from `content/projects.ts`. Give `outcome` a `coverLabel` when its label is too long for the strip. For a demonstration, set `demoEmbedUrl` to the player's HTTPS embed address using `url(...)`. Omit it to leave out both the chapter link and the video section.

## Known limitations

- Without JavaScript on a narrow screen, the top bar's section links do not all fit and the row scrolls sideways inside the bar rather than opening a menu.
- In Chromium, right-clicking outside the open phone menu closes the menu and still opens the browser's context menu on the page.
- Project pinning requires JavaScript, normal motion, standard colours and at least 64 by 44 root ems of space. Enlarging text or using a short window can switch panels to a longer, static layout. Browsers without CSS view timelines show the screenshot in place.
- Returning focus to the browser window can scroll back to a previously keyboard-focused link in Projects.
- On a first visit over a slow connection, some text can show in a system font for that visit (in tests at 60 ms and 9 Mb/s on a phone-sized screen, the name and footer showed in Arial on some loads). Later visits use the cached fonts.
- The Breakout Bubble repository is private: its chapter and detail page show "Private repository" with no link and its numbers have no source links.
- In the Projects row, screen readers, the Tab key and find-in-page reach only the current card. The side cards are visible but inert, so these visitors move through projects with Previous and Next or read the chapters below.
- The cover picture is served as WebP only. AVIF at matching quality measured within 5% of the WebP sizes (384 against 402 KB at 2720 px wide), too little to justify a second format.
- The standalone HTML file carries the cover at 1920 px wide and the 800 px band crop only, so very large or high-density screens see a softer picture there than on the hosted site.
- The privacy and commit checks catch accidental mistakes, not deliberate evasion, and local commit hooks check less than CI.
