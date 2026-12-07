import { projects } from "../../content";
import { ProjectCard } from "./ProjectCard";
import { ProjectShot } from "./ProjectShot";
import { ProjectsStage } from "./ProjectsStage";

/** The home page: every project in reading order, each one card holding its screenshot and its details, one to a screen on a wide display. */
export function ProjectsHome() {
  return (
    <div data-projects-home="">
      <ProjectsStage
        projects={projects.map((project, index) => ({
          slug: project.slug,
          title: project.title,
          card: <ProjectCard project={project} media={<ProjectShot image={project.image} lead={index === 0} />} />,
        }))}
      />
    </div>
  );
}
