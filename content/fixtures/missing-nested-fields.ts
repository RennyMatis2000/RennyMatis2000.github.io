import type { Project } from "../types";
import { base } from "./base";

const { size: _size, ...teamNoSize } = base.team;
export const missingTeamSize: Project = { ...base, team: teamNoSize };

const { role: _role, ...teamNoRole } = base.team;
export const missingTeamRole: Project = { ...base, team: teamNoRole };

const { src: _src, ...imageNoSrc } = base.image;
export const missingImageSrc: Project = { ...base, image: imageNoSrc };

const { width: _width, ...imageNoWidth } = base.image;
export const missingImageWidth: Project = { ...base, image: imageNoWidth };

const { height: _height, ...imageNoHeight } = base.image;
export const missingImageHeight: Project = { ...base, image: imageNoHeight };

const { alt: _alt, ...imageNoAlt } = base.image;
export const missingImageAlt: Project = { ...base, image: imageNoAlt };

const { value: _value, ...factNoValue } = base.facts[0];
export const missingFactValue: Project = { ...base, facts: [factNoValue, base.facts[1]] };

const { label: _label, ...factNoLabel } = base.facts[0];
export const missingFactLabel: Project = { ...base, facts: [factNoLabel, base.facts[1]] };

const { source: _source, ...factNoSource } = base.facts[0];
export const missingFactSource: Project = { ...base, facts: [factNoSource, base.facts[1]] };

const { value: _outcomeValue, ...outcomeNoValue } = base.outcome;
export const missingOutcomeValue: Project = { ...base, outcome: outcomeNoValue };

const { label: _outcomeLabel, ...outcomeNoLabel } = base.outcome;
export const missingOutcomeLabel: Project = { ...base, outcome: outcomeNoLabel };

const { source: _outcomeSource, ...outcomeNoSource } = base.outcome;
export const missingOutcomeSource: Project = { ...base, outcome: outcomeNoSource };

const { url: _url, ...repoNoUrl } = base.repo;
export const missingRepoUrl: Project = { ...base, repo: repoNoUrl };

const { visibility: _visibility, ...repoNoVisibility } = base.repo;
export const missingRepoVisibility: Project = { ...base, repo: repoNoVisibility };

const { label: _stageLabel, ...stageNoLabel } = base.stages[0];
export const missingStageLabel: Project = { ...base, stages: [stageNoLabel, base.stages[1], base.stages[2], base.stages[3]] };

const { step: _stageStep, ...stageNoStep } = base.stages[0];
export const missingStageStep: Project = { ...base, stages: [stageNoStep, base.stages[1], base.stages[2], base.stages[3]] };
