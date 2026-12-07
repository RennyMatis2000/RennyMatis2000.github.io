import { yearMonth, type Education } from "./types";

export const education: readonly Education[] = [
  {
    institution: "Queensland University of Technology",
    degree: "Bachelor of Information Technology",
    majors: ["Computer Science", "Information Systems"],
    start: yearMonth("2024-02"),
    end: yearMonth("2026-12"),
    showGraduation: true,
    gpa: { value: 6.364, scale: 7.0 },
    honours: ["Executive Dean's Commendation for Academic Excellence: Semester 1 2024, Semesters 1 and 2 2025"],
  },
  {
    institution: "The University of Queensland",
    degree: "Bachelor of Business Management",
    majors: ["Human Resources"],
    start: yearMonth("2018-02"),
    end: yearMonth("2020-11"),
    gpa: { value: 5.8, scale: 7.0 },
    honours: ["Dean's Commendation for Academic Excellence: Semester 1 2020"],
  },
];
