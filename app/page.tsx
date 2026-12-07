import { pageDescriptions } from "../content";
import { ProjectsHome } from "../features/projects";
import { pageTitle } from "../shell";
import { pageMetadata } from "./metadata";

export const metadata = pageMetadata("/", pageTitle("Projects"), pageDescriptions.projects);

export default function Home() {
  return <ProjectsHome />;
}
