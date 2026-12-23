import { slug, url, type Project } from "./types";

/** The 640-pixel-wide copy of a project screenshot that phones and narrow columns load. */
export function compactImage(src: string) {
  return { src: src.replace("/projects/", "/projects/compact/"), width: 640 };
}

/** The note the Projects row shows under a project with a private repository, or `undefined` for a public one. */
export function privateRepositoryNote({ title, repo }: Pick<Project, "title" | "repo">): string | undefined {
  return repo.visibility === "private" ? `${title}’s repository is private.` : undefined;
}

/**
 * The opening cover's decorative drawing as WebP files from a 2720 x 1530 source: the full picture at three widths for
 * the wide cover, a 1836 x 1062 crop centred on the drawing for the band that phones, tablets and short windows show,
 * and the same ink wash with the drawing painted out, which the Projects opening sits on.
 */
export const coverImage = {
  width: 2720,
  height: 1530,
  full: [
    { src: "/cover/cover-1280.webp", width: 1280 },
    { src: "/cover/cover-1920.webp", width: 1920 },
    { src: "/cover/cover-2720.webp", width: 2720 },
  ],
  band: [
    { src: "/cover/cover-band-800.webp", width: 800 },
    { src: "/cover/cover-band-1400.webp", width: 1400 },
    { src: "/cover/cover-band-1836.webp", width: 1836 },
  ],
  wash: [
    { src: "/cover/wash-1280.webp", width: 1280 },
    { src: "/cover/wash-1920.webp", width: 1920 },
  ],
} as const;

/** The line at the foot of the Projects opening that tells the reader the chapters follow below it. */
export const chapterCue = "Scroll through the projects";

/** The projects in display order, each with everything its chapter shows. */
export const projects: readonly [Project, ...Project[]] = [
  {
    slug: slug("second-earth"),
    title: "Second Earth",
    resumeSummary:
      "Ranked candidates for further study among 6,470 exoplanets using Power BI and DAX. Independently reproduced all 5,835 similarity scores in Python with pandas and pytest.",
    category: "Power BI contest entry",
    year: 2026,
    team: { size: 1, role: "Solo analyst and developer" },
    image: {
      src: "/projects/second-earth-census.webp",
      width: 1280,
      height: 720,
      alt: "The Census page of the Second Earth Power BI report: a dark orbital disc with a green habitable-zone band places 5,790 planets by star type around Venus, Earth and Mars reference rings, with 21 rocky in-zone candidates marked as white discs beside cards showing 6,470 planets found since 1992, discovery methods and habitable-zone shares.",
    },
    cardQuestion: "Which five of 6,470 planets should astronomers study in the search for a second Earth?",
    figureCaption: "White dots mark 21 rocky candidates in the green habitable zone.",
    sector: "Technology",
    problem: "Telescope time is limited, and uncertain measurements can make a planet look more Earth-like than it is.",
    purpose:
      "Second Earth audits a five-table NASA Exoplanet Archive snapshot of 6,470 planets and narrows it to 21 baseline Earth-like candidates, scoring uncertainty with one-sigma error ranges rather than relying on a point estimate. It isolates incomplete or zero-error records, models split-normal habitable-zone probabilities and action tiers in DAX, and compares top candidates across five sensitivity rankings so 5 verified worlds stand out as ready to observe. Every calculation and visual rule is independently cross-validated in Python against the raw CSV files with zero discrepancies.",
    ownership:
      "I audited five NASA data tables and built a Power BI report that accounts for uncertainty when ranking planets. I checked every score independently in Python.",
    stages: [
      {
        label: "Five-table dataset audit",
        meta: "6,470 records across 5 tables",
        detail: "Data profiling, negative lower-error normalization and missing-data isolation",
        step: "I audited the frozen five-table NASA Exoplanet Archive schema (6,470 planets across 4,862 stars, 139 discovery methods, 35 years and 8 Solar System reference rows) with zero schema changes. Lower-error columns store negative values (4,488 on radius, 4,742 on starlight), so every interval rule normalizes them with absolute values, while 596 records missing starlight, 39 with literal zero errors and 680 total unplaceable records are isolated rather than filled with guessed values.",
      },
      {
        label: "Uncertainty modelling and tiers",
        meta: "Split-normal probabilities in DAX",
        detail: "One-sigma ranges, zone probabilities and four ordered action tiers",
        step: "Applying the baseline Earth-like criteria (0.5 to 1.6 Earth radii, Kopparapu habitable-zone starlight and 2,300 to 7,500 K stars), I built DAX columns and measures for log zone positions and split-normal probabilities over asymmetric one-sigma errors. Each candidate is assigned to the first matching action tier: Hold for disputed planets (3), Measure size first for estimated radii (7), Re-measure first when a range crosses a limit or an error is missing or zero (6), and Observe now when ranges stay wholly inside (5).",
      },
      {
        label: "Sensitivity analysis and Python audit",
        meta: "5 rankings and 5,835-row parity",
        detail: "Kepler-1649 c leads 4 of 5 rankings; Python validates every metric",
        step: "Testing five alternative ranking rules separates robust picks from fragile ones: Kepler-1649 c holds first place in four of five rankings, whereas TOI-700 d leads on Earth Similarity alone (0.925) but drops to sixth once its starlight uncertainty crosses the hot edge. I wrote an independent pandas and pytest verification suite over the raw CSVs that reproduces all 5,835 Earth Similarity scores and every exported report metric with zero discrepancies.",
      },
      {
        label: "Decision report and accessibility",
        meta: "Three-page Power BI report",
        detail: "The Census, The Shortlist and The method in native Power BI visuals",
        step: "Decision-makers move from The Census (5,790 placed worlds and transit versus radial-velocity discovery skew) to The Shortlist's 21-row ranked table, similarity-distance scatter and planet detail card, and verify the methodology on The method. Built exclusively with native Power BI visuals, the report passes automated tab-order, live screen-reader alt text, WCAG 2 contrast and colour-vision checks.",
      },
    ],
    built: [
      "Audited the five-table NASA Exoplanet Archive dataset (6,470 rows across 4,862 stars) in Python, normalizing negative lower-error columns and isolating 596 missing starlight records, 39 literal zero-error records and 680 total unplaceable records without filling in guessed values.",
      "Built the semantic model extensions in DAX for log habitable-zone positions, split-normal uncertainty probabilities over asymmetric one-sigma errors, four ordered action tiers and five sensitivity rankings.",
      "Designed and built three interactive Power BI pages (The Census, The Shortlist and The method) and a custom detail tooltip using exclusively native visuals, verified for keyboard navigation, live alt text, WCAG 2 contrast and colour-vision accessibility.",
      "Wrote an independent Python (pandas and pytest) validation suite that recalculates every funnel count, uncertainty chance and all 5,835 scored records against the Power BI model exports with zero discrepancies.",
    ],
    facts: [
      {
        value: 6470,
        label: "planets screened, 21 shortlisted and 5 ready to observe",
        source: url(
          "https://github.com/RennyMatis2000/Second-Earth-Power-BI-Contest-Project/blob/80b9a358c0f4126cc0f506e41b8387e5f7170f96/docs/data-audit.md#the-nested-funnel",
        ),
      },
      {
        value: 680,
        label: "records excluded from the orbital chart because of missing or unusable data",
        source: url(
          "https://github.com/RennyMatis2000/Second-Earth-Power-BI-Contest-Project/blob/80b9a358c0f4126cc0f506e41b8387e5f7170f96/docs/writeup.md#uncertainty-and-missing-data",
        ),
      },
      {
        value: 5835,
        label: "scores independently checked in Python with zero discrepancies",
        source: url(
          "https://github.com/RennyMatis2000/Second-Earth-Power-BI-Contest-Project/blob/80b9a358c0f4126cc0f506e41b8387e5f7170f96/docs/data-audit.md#earth-similarity-parity",
        ),
      },
    ],
    solved:
      "Astronomers can prioritise targets for telescope time and see which candidates still need better measurements.",
    limitations: [
      "The NASA catalogue is a snapshot from 15 November 2026. Transit detections account for 4,799 planets (74%), favouring large planets close to their stars.",
      "Missing or zero starlight and missing habitable-zone boundaries rule out 680 planets from the orbital chart and 695 from the distance view.",
      "The model treats size and habitable-zone estimates as independent, although both depend on stellar radius. It uses split-normal distributions from published one-sigma errors because raw samples were unavailable. It assumes exact Kopparapu zone boundaries.",
      "Of the 21 candidates, 9 have estimated radii. Eight estimates use minimum mass, so those planets could be larger. Three TRAPPIST-1 planets use extrapolated zone boundaries and two candidates have only upper mass limits. Kepler-62 f has zero reported starlight error, so the model gives no zone probability.",
    ],
    outcome: {
      value: 6470,
      label: "NASA exoplanet records narrowed to 21 candidates and 5 ready to observe",
      coverLabel: "NASA exoplanet records narrowed to 5 ready to observe",
      source: url(
        "https://github.com/RennyMatis2000/Second-Earth-Power-BI-Contest-Project/blob/80b9a358c0f4126cc0f506e41b8387e5f7170f96/docs/data-audit.md#the-nested-funnel",
      ),
    },
    outcomeSequence: [
      { value: 6470, label: "Exoplanet records" },
      { value: 21, label: "Candidates" },
      { value: 5, label: "Ready to observe" },
    ],
    stack: ["Power BI (PBIR and TMDL)", "DAX", "Python", "pandas", "pytest"],
    repo: {
      url: url("https://github.com/RennyMatis2000/Second-Earth-Power-BI-Contest-Project"),
      visibility: "public",
    },
  },
  {
    slug: slug("breakout-bubble"),
    title: "Breakout Bubble",
    resumeSummary:
      "Led a two-person team building a Jira app for Codegeist 2026. Built the TypeScript engine that checks each agent’s permissions and records decisions in Confluence.",
    category: "Codegeist hackathon app",
    year: 2026,
    team: { size: 2, role: "Project manager and lead developer" },
    image: {
      src: "/projects/breakout-bubble-diagram.webp",
      width: 1280,
      height: 854,
      alt: "Diagram of one breakout. Alex's context goes only to Alex's agent and Sam's only to Sam's. Inside a bubble the two agents agree the brief, write sealed positions, show both at once with an echo check and review each other, then each decision goes to its owner and onto a Confluence decision page.",
    },
    cardQuestion: "Who makes the final call after a software handover?",
    figureCaption: "Two independent reviews feed into one decision.",
    sector: "Technology",
    problem: "Software teams lose time to meetings at each handover, and decisions often have no owner.",
    purpose:
      "Breakout Bubble is our Atlassian Codegeist 2026 entry, competing in Apps for Software Teams and aiming for the Best Agents prize. It gives each person on a Jira work item an AI agent that sees only what they can see. The two agents write sealed positions, find the gaps in each other's and send each judgement call to its owner, so handovers need fewer meetings.",
    ownership:
      "I led the two-person team and designed the handover process. I built the review engine, permission checks and decision log while my teammate built the screens.",
    stages: [
      {
        label: "Each person's view of a Jira item",
        meta: "Agent lens and sharing checks",
        detail: "Each agent sees only what its person can read or chooses to share",
        step: "Each person on a Jira work item gets an AI agent that sees only what they can see. I built each agent's lens and the sharing checks, so an item crosses only when both people can read it or its owner shares it.",
      },
      {
        label: "Sealed positions and cross-review",
        meta: "Phase machine and echo check",
        detail: "Two agents write sealed positions, reveal both at once and review each other",
        step: "Inside a breakout, the two agents agree the brief, write sealed positions, show both at once with an echo check and find the gaps in each other's work. I built the phase machine, queued model turns, cross-review, echo check and free model routes with a fallback.",
      },
      {
        label: "A judgement call",
        detail: "Open decisions routed with an audit log",
        step: "When the agents surface a disagreement or gap, the engine turns it into a judgement call and records the trail in the audit log. I built the Forge SQL store, owner routing and the audit log.",
      },
      {
        label: "Its owner and decision page",
        meta: "Confluence decision page",
        detail: "Each decision lands with its owner on a Confluence decision page",
        step: "Each judgement call goes straight to its owner and onto a Confluence decision page, so the team can see who owns each decision without calling another meeting.",
      },
    ],
    built: [
      "I managed the project, writing the architecture and the pull request plan, splitting it into two tracks and handing the screens track to my teammate.",
      "I built the engine track, from the shared contract and guardrails to the Forge SQL store, the phase machine and the queued model turns.",
      "I built each agent's lens and the sharing checks, so an item crosses only when both people can read it or its owner shares it.",
      "I built cross-review, the echo check, owner routing, the audit log and free model routes with a fallback.",
    ],
    facts: [
      {
        value: 16,
        label: "pull requests for the review engine",
        source: url(
          "https://github.com/RennyMatis2000/Breakout-Bubble/blob/5ac9c2d30ed083bfe7f696edae5c213ce8228b38/docs/decisions/plan.md#tracks-joins-and-capacity-5-to-17-dec",
        ),
      },
      {
        value: 179,
        label: "commits I authored",
        source: url(
          "https://github.com/RennyMatis2000/Breakout-Bubble/commits/5ac9c2d30ed083bfe7f696edae5c213ce8228b38/?author=RennyMatis2000",
        ),
      },
    ],
    solved:
      "Each handover produces a Confluence page that records the decisions, who owns them and how the team reached them.",
    outcome: {
      value: 16,
      label: "engine pull requests built across Jira and Confluence",
      source: url(
        "https://github.com/RennyMatis2000/Breakout-Bubble/blob/5ac9c2d30ed083bfe7f696edae5c213ce8228b38/docs/decisions/plan.md#tracks-joins-and-capacity-5-to-17-dec",
      ),
    },
    stack: [
      "TypeScript",
      "Atlassian Forge",
      "Forge SQL",
      "Jira and Confluence APIs",
      "Cloudflare Workers AI",
      "Vitest",
      "TLA+",
    ],
    demoEmbedUrl: url("https://www.youtube-nocookie.com/embed/iVdESY991M0"),
    repo: { url: url("https://github.com/RennyMatis2000/Breakout-Bubble"), visibility: "public" },
  },
  {
    slug: slug("capstone"),
    title: "Student Risk and Advisor Briefing",
    category: "Team capstone",
    year: 2026,
    team: { size: 5, role: "Backend developer" },
    image: {
      src: "/projects/capstone-dashboard.webp",
      width: 1280,
      height: 800,
      alt: "Student attrition risk dashboard: filters for risk level, course, field of education, origin and age band beside the overview, with the total and at-risk student counts and a risk-level bar chart.",
    },
    cardQuestion: "Which students might need support?",
    figureCaption: "Advisors can filter risk levels by course and age.",
    sector: "Education",
    problem: "Advisors who find out late that a student is struggling have little time left to help them stay.",
    purpose:
      "Student Risk and Advisor Briefing shows advisors which students a risk model has flagged and drafts a briefing on each one, which the advisor reviews before acting. One Python service sits behind the web app, a REST API, five MCP tools and Databricks AI/BI dashboards, and it saves a briefing only after the briefing passes validation.",
    ownership:
      "I created the synthetic records, built the risk model and dashboard filters, and extended the service that generates and checks briefings. I tested the workflow from the API through to storage.",
    stages: [
      {
        label: "Student records",
        meta: "Delta tables",
        detail: "Synthetic data and student lookup",
        step: "Student records sit in Delta tables. I made the synthetic data and built student lookup.",
      },
      {
        label: "Risk model",
        detail: "Machine learning model flags students",
        step: "I built the risk model. It flags students using machine learning.",
      },
      {
        label: "Validated briefing",
        gate: { steps: ["Draft", "Validate", "Save"], retry: "Retry once on failure" },
        detail: "Saved only after validation passes",
        step: "I extended the backend services, starting with briefing orchestration that retries a failed generation once. I made the service store only briefings that pass validation, so an advisor reviews checked text before acting on it.",
      },
      {
        label: "Advisor review",
        detail: "Databricks AI/BI dashboard, filtering and drill-down",
        step: "I built the dashboard's filtering and drill-down. Advisors filter, drill down and review each validated briefing before acting.",
      },
    ],
    built: [
      "I made the synthetic data, built the risk model and student lookup, and built the dashboard's filtering and drill-down.",
      "I extended the backend services, starting with briefing orchestration that retries a failed generation once.",
      "I made the service store only briefings that pass validation, so an advisor reviews checked text before acting on it.",
      "I wrote the automated workflow tests that drive those paths from the API down to storage.",
    ],
    facts: [
      {
        value: 27,
        label: "automated test files in the app's test suite",
        source: url(
          "https://github.com/RennyMatis2000/Capstone_T115/tree/e29921d7d667d589bd165ce8b1b5327d52c03317/student_attrition_risk_app/tests",
        ),
      },
      {
        value: 5,
        label: "MCP tools serving student data and briefings",
        source: url(
          "https://github.com/RennyMatis2000/Capstone_T115/blob/e29921d7d667d589bd165ce8b1b5327d52c03317/student_attrition_risk_app/src/student_attrition_risk/mcp_server.py",
        ),
      },
    ],
    solved:
      "Advisors can filter flagged cases and review a summary of each student’s record before deciding whom to contact.",
    limitations: [
      "Risk scores flag cases for review. They are not calibrated probabilities. The public version uses a small set of synthetic records for offline checks and includes no student data or training pipeline.",
      "The model endpoint, SQL connector and Databricks Volume still need live testing. Without a configured volume, stored data disappears when the process stops.",
      "Validation checks the four required sections and allows one retry. An advisor must check the content before acting.",
      "The external dashboard link stays disabled until live refresh, caching and runtime compatibility are verified. The current tests run offline with SQLite.",
    ],
    outcome: {
      value: 5,
      label: "MCP tools serving validated advisor briefings",
      source: url(
        "https://github.com/RennyMatis2000/Capstone_T115/blob/e29921d7d667d589bd165ce8b1b5327d52c03317/student_attrition_risk_app/src/student_attrition_risk/mcp_server.py",
      ),
    },
    stack: ["Python", "FastAPI", "REST API", "MCP server", "Databricks AI/BI dashboards", "Machine learning"],
    repo: { url: url("https://github.com/RennyMatis2000/Capstone_T115"), visibility: "public" },
  },
  {
    slug: slug("foodievent"),
    title: "FoodieVent",
    resumeSummary:
      "Led a four-person team building a Flask event booking app. Implemented sign-in, event search and booking history using SQLAlchemy.",
    category: "Team web app",
    year: 2025,
    team: { size: 4, role: "Team lead" },
    image: {
      src: "/projects/foodievent-home.webp",
      width: 1280,
      height: 800,
      alt: "The FoodieVent home page has a green gradient banner patterned with two circles. Register Now and Login buttons sit above a pale green panel for searching events.",
    },
    cardQuestion: "How can guests find and book food events?",
    figureCaption: "Guests can search for food and drink events.",
    sector: "Tourism and hospitality",
    problem:
      "Food and drink event organisers need somewhere to list an event and sell its tickets, and guests need an easy way to find one.",
    purpose:
      "FoodieVent puts both on one site, where organisers publish and update events while guests search by category, buy tickets and look back over their bookings. It is a Flask web app with accounts, a SQLAlchemy data model and pages rendered on the server.",
    ownership:
      "I led the team and merged our work through pull requests. I built the data model, sign-in, event search, live status updates and booking history, along with the shared layout and error handling.",
    stages: [
      {
        label: "Organisers' events",
        meta: "SQLAlchemy models and accounts",
        detail: "Organisers sign in, publish events and keep event status live",
        step: "Organisers publish and update food and drink events on one site with user accounts and live event status. I built the SQLAlchemy data models, user authentication and live event status.",
      },
      {
        label: "Search and ticketing",
        meta: "Flask server-rendered pages",
        detail: "Guests filter by category and order tickets",
        step: "Guests search events by category and buy tickets on server-rendered Flask pages. I built event search, ordering, the shared page layout and error handling.",
      },
      {
        label: "A booking",
        detail: "Ticket orders saved against the guest's account",
        step: "Each ticket order is stored through the SQLAlchemy data model so the guest has a record of every booking they make.",
      },
      {
        label: "The guest",
        detail: "Guests find events, buy tickets and review booking history",
        step: "Guests browse upcoming events from the home page, buy tickets and look back over their booking history whenever they return.",
      },
    ],
    built: [
      "I led the team and owned the repo, merging everyone's branches through pull requests.",
      "I built the data models and user authentication.",
      "I built live event status, event search and ordering, and booking history.",
      "I built the shared page layout and the app's error handling.",
    ],
    facts: [
      {
        value: 101,
        label: "commits I authored",
        source: url(
          "https://github.com/RennyMatis2000/FoodieVent/commits/9eff87d1b5f20e6b6f7fed026cbbbc14c8b5e46f/?author=RennyMatis2000",
        ),
      },
      {
        value: 143,
        label: "commits across the whole team",
        source: url("https://github.com/RennyMatis2000/FoodieVent/commits/9eff87d1b5f20e6b6f7fed026cbbbc14c8b5e46f/"),
      },
    ],
    solved:
      "Organisers can update event listings and their live status in one place. Guests can search by category, buy tickets and revisit past bookings.",
    outcome: {
      value: 101,
      label: "of 143 team commits delivering auth, search and ticketing",
      source: url(
        "https://github.com/RennyMatis2000/FoodieVent/commits/9eff87d1b5f20e6b6f7fed026cbbbc14c8b5e46f/?author=RennyMatis2000",
      ),
    },
    stack: [
      "Python",
      "Flask",
      "Flask-SQLAlchemy",
      "Flask-Login",
      "Flask-WTF",
      "Flask-Bcrypt",
      "Bootstrap-Flask",
      "HTML",
      "CSS",
    ],
    repo: { url: url("https://github.com/RennyMatis2000/FoodieVent"), visibility: "public" },
  },
  {
    slug: slug("smartcookie"),
    title: "SmartCookie",
    resumeSummary:
      "Built a JavaFX chat screen that uses students’ notes to generate study tips. Implemented the Java study goal model and SQLite storage, and wrote JUnit tests for the model.",
    category: "Team desktop app",
    year: 2025,
    team: { size: 5, role: "Desktop app developer" },
    image: {
      src: "/projects/smartcookie-landing.webp",
      width: 1280,
      height: 720,
      alt: "SmartCookie landing screen: the smiling cookie mascot, Login and Register buttons, and sample study tips, advice, quotes and predictions.",
    },
    cardQuestion: "How can students get advice tailored to their notes?",
    figureCaption: "The welcome screen previews a study tip.",
    sector: "Education",
    problem: "Generic study advice rarely fits what a student is learning, and motivation fades when they study alone.",
    purpose:
      "SmartCookie reads a student's own study notes and turns them into a daily fortune, study tips, advice and quotes that fit that material, next to study goals they can track. It is a JavaFX desktop app that sends the notes to Google's Gemini model and keeps study goals in a local SQLite database.",
    ownership:
      "I built the chat screen that connects students’ notes to Gemini, designed the SQLite storage for study goals and wrote 20 unit tests for the study goal model.",
    stages: [
      {
        label: "A student's notes",
        meta: "JavaFX desktop app",
        detail: "Students upload their own study material",
        step: "A student uploads their own study notes inside the JavaFX desktop app so the advice starts from what they are actually learning.",
      },
      {
        label: "Gemini reads them",
        meta: "AI chatbot screen",
        detail: "Replies draw directly on the uploaded notes",
        step: "The app sends the uploaded notes to Google's Gemini model. I built the AI chatbot screen so Gemini's replies draw on the student's own notes.",
      },
      {
        label: "Study tips that fit",
        meta: "SQLite over JDBC",
        detail: "Daily tips, advice and quotes beside tracked study goals",
        step: "Gemini turns the notes into a daily fortune, study tips, advice and quotes that fit the material, while local SQLite storage tracks the student's study goals. I built the study-goal domain model and its JUnit 5 tests, the DAO interface and the SQLite DAO.",
      },
      {
        label: "The student",
        detail: "Personalised guidance and tracked goals in one app",
        step: "The student gets tailored study tips and tracks their study goals in one desktop app rather than relying on generic advice.",
      },
    ],
    built: [
      "I built the AI chatbot screen, where Gemini's replies draw on the study notes the student uploaded.",
      "I built the study-goal data layer, from the domain model and its interfaces to the SQLite DAO over JDBC.",
      "I wrote 20 JUnit 5 unit tests for the study-goal domain model.",
    ],
    facts: [
      {
        value: 20,
        label: "JUnit 5 unit tests on the study-goal domain model",
        source: url(
          "https://github.com/RennyMatis2000/SmartCookie/blob/e7738fa1b0971f4742b36e53caa6c944a432e841/src/test/java/StudyGoalTest.java",
        ),
      },
      {
        value: 7,
        label: "study-goal operations in the data-access interface",
        source: url(
          "https://github.com/RennyMatis2000/SmartCookie/blob/e7738fa1b0971f4742b36e53caa6c944a432e841/src/main/java/cab302/iirtt/assignment1/model/IStudyGoalDAO.java",
        ),
      },
    ],
    solved: "Students can ask questions about their notes and track study goals in the same desktop app.",
    outcome: {
      value: 20,
      label: "JUnit 5 tests covering the study-goal domain model",
      source: url(
        "https://github.com/RennyMatis2000/SmartCookie/blob/e7738fa1b0971f4742b36e53caa6c944a432e841/src/test/java/StudyGoalTest.java",
      ),
    },
    stack: ["Java", "JavaFX (FXML)", "SQLite over JDBC", "JSON", "JUnit 5", "Maven"],
    repo: { url: url("https://github.com/RennyMatis2000/SmartCookie"), visibility: "public" },
  },
];
