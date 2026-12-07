import type { SkillGroup } from "./types";

export const skillGroups: readonly SkillGroup[] = [
  { name: "Programming", items: ["Python", "Java", "C#"] },
  { name: "Web development", items: ["HTML", "CSS", "JavaScript", "Flask", "Bootstrap", "REST APIs"] },
  { name: "Data and databases", items: ["SQL", "SQLite", "MongoDB", "Neo4j", "Cypher", "SQLAlchemy", "Databricks"] },
  {
    name: "AI and machine learning",
    items: ["AI Agent Workflows", "AI/BI Dashboards", "TensorFlow", "Keras", "Google Gemini API"],
  },
  { name: "Analysis and delivery", items: ["Requirements analysis", "Agile", "Scrum", "Kanban", "GitHub"] },
  {
    name: "Professional skills",
    items: ["Stakeholder communication", "Teamwork", "Project coordination", "Problem solving", "Customer service"],
  },
];
