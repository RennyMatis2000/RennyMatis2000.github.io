import type { ComponentPropsWithoutRef } from "react";
import { SectionLink } from "./SectionLink";

/**
 * The attribute a ProjectLink names its project with. The Projects row receives it as a prop and listens for clicks
 * on links that carry it; client code reads it from there rather than importing this module, which would pull the
 * shell and its content into the browser bundle.
 */
export const projectLinkAttribute = "data-show-project";

type ProjectLinkProps = Omit<ComponentPropsWithoutRef<"a">, "href"> & { readonly slug: string };

/**
 * A link to the Projects section that names one project, so the Projects row can bring that project to the middle
 * before the page lands there. Without scripts it lands on Projects showing the first project.
 */
export function ProjectLink({ slug, ...props }: ProjectLinkProps) {
  return <SectionLink {...props} sectionId="projects" {...{ [projectLinkAttribute]: slug }} />;
}
