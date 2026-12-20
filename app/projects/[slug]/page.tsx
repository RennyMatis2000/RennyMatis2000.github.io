import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { profile, projects } from "../../../content";
import { ProjectDetail } from "../../../features/projects";
import { Footer, TopBar } from "../../../shell";
import { pageMetadata } from "../../metadata";

export const dynamicParams = false;

export function generateStaticParams() {
  return projects.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ readonly slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = projects.find((entry) => entry.slug === slug);
  if (project === undefined) notFound();
  return pageMetadata(`/projects/${project.slug}/`, `${project.title} | ${profile.name}`, project.problem, {
    url: `/og/${project.slug}.png`,
    alt: `${project.title} — ${project.problem}`,
  });
}

export default async function ProjectPage({ params }: { readonly params: Promise<{ readonly slug: string }> }) {
  const { slug } = await params;
  const project = projects.find((entry) => entry.slug === slug);
  if (project === undefined) notFound();
  return (
    <>
      <TopBar base="/#" />
      <main id="main">
        <ProjectDetail project={project} />
      </main>
      <Footer base="/#" />
    </>
  );
}
