import { yearMonth, type Role } from "./types";

export const roles: readonly Role[] = [
  {
    title: "Project Manager, Full-stack Developer and AI Engineer",
    org: "Queensland University of Technology",
    unit: "Data and Analytics, Digital Business Solutions | Work Integrated Learning (WIL)\nAI-Driven Insight Discovery: Exploring ML, Agents and MCP on Databricks",
    start: yearMonth("2026-03"),
    end: yearMonth("2026-10"),
    summary:
      "Python backend services for Databricks student attrition risk and advisor briefing workflows, AI/BI dashboard filtering and drill-downs, ML models with leakage checks, specification-driven AI agent workflows with human review, and Kanban-to-Scrum delivery.",
    bullets: [
      "Developed Python back-end services for a Databricks student attrition risk application, retrieving student and prediction data from Delta tables and supporting advisor briefing workflows.",
      "Implemented interactive filtering, drill-down views and enhanced student risk visualisations within AI/BI Dashboards to support academic advisor review.",
      "Developed machine learning (ML) models with data preparation, feature selection and leakage checks, and evaluated performance on held-out data.",
      "Orchestrated AI Agent Workflows for specification-driven development, code generation, independent code review and testing, with human review of outputs.",
      "Coordinated the transition from Kanban to Scrum, maintained GitHub Projects and sprint reports, and documented and presented technical decisions, test outcomes and application functionality to stakeholders.",
    ],
  },
  {
    title: "Onsite Manager",
    org: "The Cove",
    start: yearMonth("2024-01"),
    end: "present",
    summary:
      "Coordinates letting, caretaking, owners, tenants and contractors; maintains trust account records and ledgers in REI Master.",
    bullets: [
      "Coordinate letting agent and caretaker duties, liaising with owners, tenants, contractors and service providers to resolve concerns and organise services.",
      "Maintain trust account records and ledgers in REI Master, and publish property listings through realestate.com and other portals.",
    ],
  },
  {
    title: "Restaurant Team Member",
    org: "O&Bowl Robina",
    start: yearMonth("2022-01"),
    end: yearMonth("2024-01"),
    summary:
      "Served customers, prepared food and recommended dishes based on dietary requirements, while coordinating daily tasks and work schedules.",
    bullets: [
      "Served customers, prepared food and recommended selections based on dietary requirements, while coordinating daily tasks and work schedules.",
    ],
  },
  {
    title: "Human Resources Coordinator",
    org: "G8 Education",
    start: yearMonth("2021-09"),
    end: yearMonth("2021-12"),
    summary:
      "Supported Employee Relations and employee remediation records across Preceda, E-tivity and Page-Up; interpreted awards and legislation and analysed HR data in Excel.",
    bullets: [
      "Supported the Employee Relations team and employee remediation program through records management and departmental coordination, using Preceda, E-tivity and Page-Up.",
      "Interpreted employment contracts, awards and legislation, analysed HR data in Microsoft Excel, and guided employees and centres by email and phone using AWS Phones.",
    ],
  },
];
