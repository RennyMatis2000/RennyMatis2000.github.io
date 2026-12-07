# Portfolio

This repository holds the portfolio website of Renny Matis, an Information Technology graduate who builds AI and full-stack software. The site shows Renny's projects, experience and contact details. It has a dark theme. It works on desktop and phone screens.

The site has three pages and a "Page not found" page:

- Projects (`/`) shows one card for each project. A card shows an image, the business problem, the solution and Renny's contributions. It also shows numbers with links to their sources, the tech stack and a link to the code.
- About (`/about/`) shows an introduction, Renny's work experience, skills and education.
- Contact (`/contact/`) shows Renny's email address, LinkedIn and GitHub profiles, a résumé PDF and a short list of details.

## Stack

- Framework: Next.js 16 (App Router) and React 19. Next.js exports the site as static files.
- Language: TypeScript 6 in strict mode.
- Styling: CSS Modules and CSS custom properties for the design tokens.
- Fonts: Figtree for text and Newsreader for headings. The build downloads the fonts. The site serves them from its own files. `CREDITS.md` gives the licences.
- Résumé: The build prints the résumé to PDF with Playwright.
- Tests: Vitest, Testing Library and fast-check for unit tests. Playwright and axe-core for browser and accessibility tests. Lighthouse CI for performance and accessibility.
- Code checks: ESLint, stylelint, Prettier and secretlint. Project scripts find phone numbers, email addresses and secrets in files and commits.
- CI: GitHub Actions runs all tests and checks on each pull request and push. Dependabot proposes updates each week.
- Hosting: GitHub Pages. The deploy job runs when a push to `main` passes CI and the repository is public.

## Known limitations

- Older browsers (before Chrome 125, Safari 15.4 or Firefox 118) do not support CSS `mod()`. In these browsers, the dot in the side panel stays at the top. The project titles show on top of each other.
- On a desktop screen, the Projects page moves one project at a time. This layout needs a screen height of approximately 860 px, or 900 px at 1280 px wide. Smaller screens get a column that scrolls. A resize or zoom between the two layouts can lose the visitor's place and keyboard focus.
- Some accessibility gaps remain. A screen reader does not announce a step to the next project. Desktop menu links are 36 px high, less than the 44 px elsewhere. On phones, the Tab key can move out of the open menu. The GitHub and LinkedIn icons can lose contrast in forced-colours mode.
- The Breakout Bubble repository is private. Its card shows "Private repository" with no link. Its numbers have no source links.
- Some route prefetches return 404 errors in the browser console. These errors do not stop navigation.
- The privacy checks do not find all phone numbers, email addresses and secrets. Encoded or split text, file names, binary files and built JavaScript files can pass the checks. Digits in a CSS colour function can also pass. The local commit hooks check less than CI.
