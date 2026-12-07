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

const { url: _url, ...repoNoUrl } = base.repo;
export const missingRepoUrl: Project = { ...base, repo: repoNoUrl };

const { visibility: _visibility, ...repoNoVisibility } = base.repo;
export const missingRepoVisibility: Project = { ...base, repo: repoNoVisibility };
