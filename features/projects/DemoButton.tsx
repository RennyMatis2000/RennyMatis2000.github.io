import { chapterCopy, type Project } from "../../content";
import { ProjectLink } from "./ProjectLink";

export function DemoButton({ title, slug }: Pick<Project, "title" | "slug">) {
  return (
    <ProjectLink
      action="demonstration"
      href={`/projects/${slug}/#demonstration`}
      label={chapterCopy.demo}
      accessibleName={chapterCopy.demoFor(title)}
      icon={
        <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true" focusable="false">
          <path d="M3.5 2v12L14 8z" />
        </svg>
      }
    />
  );
}
