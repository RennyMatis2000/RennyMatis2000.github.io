import type { Project } from "../types";
import { base } from "./base";

export const builtTwo: Project = { ...base, built: [base.built[0], base.built[1]] };
export const builtFive: Project = { ...base, built: [base.built[0], base.built[1], base.built[2], "A fourth.", "A fifth."] };
export const factsOne: Project = { ...base, facts: [base.facts[0]] };
export const factsFour: Project = { ...base, facts: [base.facts[0], base.facts[1], base.facts[0], base.facts[1]] };
export const limitationsEmpty: Project = { ...base, limitations: [] };
export const stackEmpty: Project = { ...base, stack: [] };
export const stagesThree: Project = { ...base, stages: [base.stages[0], base.stages[1], base.stages[2]] };
export const stagesFive: Project = { ...base, stages: [base.stages[0], base.stages[1], base.stages[2], base.stages[3], base.stages[0]] };
