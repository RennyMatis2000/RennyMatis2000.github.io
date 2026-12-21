import type { SkillGroup } from "./types";

export const skillGroups: readonly SkillGroup[] = [
  { name: "Programming", items: ["Python", "Java", "C#"] },
  {
    name: "Web development",
    items: ["FastAPI", "Flask", "REST APIs", "JavaScript", "HTML", "CSS", "Bootstrap"],
  },
  {
    name: "Data and databases",
    items: [
      "SQL",
      "Databricks",
      "Power BI",
      "DAX",
      "pandas",
      "Excel",
      "SQLite",
      "SQLAlchemy",
      "MongoDB",
      "Neo4j",
      "Cypher",
    ],
  },
  {
    name: "AI and machine learning",
    items: ["AI Agent Workflows", "AI/BI Dashboards", "TensorFlow", "Keras", "Google Gemini API"],
  },
  {
    name: "Analysis and delivery",
    items: ["Git", "GitHub", "GitHub Actions", "pytest", "JUnit", "Requirements analysis", "Agile", "Scrum", "Kanban"],
  },
  {
    name: "Professional skills",
    items: ["Stakeholder communication", "Teamwork", "Project coordination", "Problem solving", "Customer service"],
  },
];
