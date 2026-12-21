import { yearMonth, type Role } from "./types";

export const roles: readonly Role[] = [
  {
    title: "Software Developer & Scrum Coordinator, QUT Industry Capstone (WIL)",
    resumePlacement: "relevant",
    symbol: "code",
    org: "Queensland University of Technology",
    unit: "Data and Analytics, Digital Business Solutions | Work Integrated Learning",
    start: yearMonth("2026-03"),
    end: yearMonth("2026-10"),
    summary:
      "Extended the Python services for our student risk application and coordinated the team’s move from Kanban to Scrum.",
    bullets: [
      "Extended our FastAPI service to validate each draft briefing before saving it. I wrote automated tests using synthetic student records to check the workflow from the API through to storage.",
      "Built a student attrition model in PySpark and evaluated it on held-out data.",
      "Added filters and drill-down views to the Databricks dashboard so academic advisers could review individual student records.",
      "Coordinated our move from Kanban to Scrum and presented technical decisions and test results to our industry partner.",
    ],
  },
  {
    title: "Onsite Manager",
    symbol: "key",
    org: "The Cove",
    start: yearMonth("2024-01"),
    end: "present",
    summary:
      "Coordinates letting and caretaking with owners, tenants and contractors, and keeps the trust account ledgers in REI Master.",
    bullets: [
      "Maintain trust account records and ledgers in REI Master and help others use the software.",
      "Work with owners and tenants to resolve concerns and arrange services with contractors.",
    ],
  },
  {
    title: "Restaurant Team Member",
    resumePlacement: "brief",
    symbol: "utensils",
    org: "O&Bowl Robina",
    start: yearMonth("2022-01"),
    end: yearMonth("2024-01"),
    summary: "Served customers and prepared food, recommending dishes to suit dietary needs.",
    bullets: [
      "Served customers, prepared food and recommended selections based on dietary requirements, while coordinating daily tasks and work schedules.",
    ],
  },
  {
    title: "Human Resources Coordinator",
    symbol: "clipboard",
    org: "G8 Education",
    start: yearMonth("2021-09"),
    end: yearMonth("2021-12"),
    summary: "Supported the Employee Relations team with records, award interpretation and HR data analysis in Excel.",
    bullets: [
      "Supported the employee remediation program by maintaining records. I also analysed HR data in Excel and interpreted employment contracts and awards.",
      "Helped employees and centres use Preceda, E-tivity, and PageUp by phone and email.",
    ],
  },
];
