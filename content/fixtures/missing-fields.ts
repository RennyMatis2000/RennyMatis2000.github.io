import type { Project } from "../types";
import { base } from "./base";

const { slug: _slug, ...noSlug } = base;
export const missingSlug: Project = noSlug;

const { title: _title, ...noTitle } = base;
export const missingTitle: Project = noTitle;

const { category: _category, ...noCategory } = base;
export const missingCategory: Project = noCategory;

const { year: _year, ...noYear } = base;
export const missingYear: Project = noYear;

const { team: _team, ...noTeam } = base;
export const missingTeam: Project = noTeam;

const { image: _image, ...noImage } = base;
export const missingImage: Project = noImage;

const { sector: _sector, ...noSector } = base;
export const missingSector: Project = noSector;

const { problem: _problem, ...noProblem } = base;
export const missingProblem: Project = noProblem;

const { purpose: _purpose, ...noPurpose } = base;
export const missingPurpose: Project = noPurpose;

const { built: _built, ...noBuilt } = base;
export const missingBuilt: Project = noBuilt;

const { facts: _facts, ...noFacts } = base;
export const missingFacts: Project = noFacts;

const { stack: _stack, ...noStack } = base;
export const missingStack: Project = noStack;

const { repo: _repo, ...noRepo } = base;
export const missingRepo: Project = noRepo;
