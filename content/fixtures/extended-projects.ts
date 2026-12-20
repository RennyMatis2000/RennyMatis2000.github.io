import { projects } from "../projects";
import type { Project } from "../types";
import { base } from "./base";

export const extendedProjects: readonly [Project, ...Project[]] = [...projects, base];
