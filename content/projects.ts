import { slug, url, type Project } from "./types";

/** The 640-pixel-wide copy of a project screenshot that phones and narrow columns load. */
export function compactImage(src: string) {
  return { src: src.replace("/projects/", "/projects/compact/"), width: 640 };
}

/** The four projects in display order, each with everything its card shows. */
export const projects: readonly [Project, Project, Project, Project] = [
  {
    slug: slug("breakout-bubble"),
    title: "Breakout Bubble",
    category: "Codegeist hackathon app",
    year: 2026,
    team: { size: 2, role: "Project manager and lead developer" },
    image: {
      src: "/projects/breakout-bubble-diagram.webp",
      width: 1280,
      height: 854,
      alt: "Diagram of one breakout. Alex's context goes only to Alex's agent and Sam's only to Sam's. Inside a bubble the two agents agree the brief, write sealed positions, show both at once with an echo check and review each other, then each decision goes to its owner and onto a Confluence decision page.",
    },
    sector: "Technology",
    problem: "Software teams lose time to meetings at each handover, and decisions often have no owner.",
    purpose:
      "Breakout Bubble is our Atlassian Codegeist 2026 entry, competing in Apps for Software Teams and aiming for the Best Agents prize. It gives each person on a Jira work item an AI agent that sees only what they can see. The two agents write sealed positions, find the gaps in each other's and send each judgement call to its owner, so handovers need fewer meetings.",
    built: [
      "I managed the project, writing the architecture and the pull request plan, splitting it into two tracks and handing the screens track to my teammate.",
      "I built the engine track, from the shared contract and guardrails to the Forge SQL store, the phase machine and the queued model turns.",
      "I built each agent's lens and the sharing checks, so an item crosses only when both people can read it or its owner shares it.",
      "I built cross-review, the echo check, owner routing, the audit log and free model routes with a fallback.",
    ],
    facts: [
      {
        value: 16,
        label: "pull requests I built on the engine track",
        source: url(
          "https://github.com/RennyMatis2000/Breakout-Bubble/blob/24b06f160d1cea24e81b1e261667c75ed3c26b05/docs/decisions/plan.md#tracks-joins-and-capacity-5-to-17-dec",
        ),
      },
      {
        value: 179,
        label: "commits I authored",
        source: url(
          "https://github.com/RennyMatis2000/Breakout-Bubble/commits/24b06f160d1cea24e81b1e261667c75ed3c26b05/?author=RennyMatis2000",
        ),
      },
    ],
    stack: [
      "TypeScript",
      "Atlassian Forge",
      "Forge SQL",
      "Jira and Confluence APIs",
      "Cloudflare Workers AI",
      "Vitest",
      "TLA+",
    ],
    repo: { url: url("https://github.com/RennyMatis2000/Breakout-Bubble"), visibility: "private" },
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
    sector: "Education",
    problem: "Advisors who find out late that a student is struggling have little time left to help them stay.",
    purpose:
      "Student Risk and Advisor Briefing shows advisors which students a risk model has flagged and drafts a briefing on each one, which the advisor reviews before acting. One Python service sits behind the web app, a REST API, five MCP tools and Databricks AI/BI dashboards, and it saves a briefing only after the briefing passes validation.",
    built: [
      "I extended the backend services, starting with briefing orchestration that retries a failed generation once.",
      "I made the service store only briefings that pass validation, so an advisor reviews checked text before acting on it.",
      "I built student lookup and the dashboard's filtering and drill-down.",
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
    stack: ["Python", "FastAPI", "REST API", "MCP server", "Databricks AI/BI dashboards", "Machine learning"],
    repo: { url: url("https://github.com/RennyMatis2000/Capstone_T115"), visibility: "public" },
  },
  {
    slug: slug("foodievent"),
    title: "FoodieVent",
    category: "Team web app",
    year: 2025,
    team: { size: 4, role: "Team lead" },
    image: {
      src: "/projects/foodievent-home.webp",
      width: 1280,
      height: 800,
      alt: "The FoodieVent home page has a green gradient banner patterned with two circles. Register Now and Login buttons sit above a pale green panel for searching events.",
    },
    sector: "Tourism and hospitality",
    problem:
      "Food and drink event organisers need somewhere to list an event and sell its tickets, and guests need an easy way to find one.",
    purpose:
      "FoodieVent puts both on one site, where organisers publish and update events while guests search by category, buy tickets and look back over their bookings. It is a Flask web app with accounts, a SQLAlchemy data model and pages rendered on the server.",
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
        label: "commits in the team's repo",
        source: url("https://github.com/RennyMatis2000/FoodieVent/commits/9eff87d1b5f20e6b6f7fed026cbbbc14c8b5e46f/"),
      },
    ],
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
    category: "Team desktop app",
    year: 2025,
    team: { size: 5, role: "Desktop app developer" },
    image: {
      src: "/projects/smartcookie-landing.webp",
      width: 1280,
      height: 720,
      alt: "SmartCookie landing screen: the smiling cookie mascot, Login and Register buttons, and sample study tips, advice, quotes and predictions.",
    },
    sector: "Education",
    problem: "Generic study advice rarely fits what a student is learning, and motivation fades when they study alone.",
    purpose:
      "SmartCookie reads a student's own study notes and turns them into a daily fortune, study tips, advice and quotes that fit that material, next to study goals they can track. It is a JavaFX desktop app that sends the notes to Google's Gemini model and keeps study goals in a local SQLite database.",
    built: [
      "I built the AI chatbot screen, where Gemini's replies draw on the study notes the student uploaded.",
      "I built the study-goal data layer, from the domain model and its interfaces to the SQLite DAO over JDBC.",
      "I wrote the JUnit 5 unit tests that verify that data layer.",
    ],
    facts: [
      {
        value: 20,
        label: "JUnit 5 unit tests on the study-goal data layer",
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
    stack: ["Java", "JavaFX (FXML)", "SQLite over JDBC", "JSON", "JUnit 5", "Maven"],
    repo: { url: url("https://github.com/RennyMatis2000/SmartCookie"), visibility: "public" },
  },
];
