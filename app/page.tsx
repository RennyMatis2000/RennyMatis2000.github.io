import type { ComponentType } from "react";
import { sections, type SectionId } from "../content";
import { Background } from "../features/background";
import { Contact, ContactDock } from "../features/contact";
import { Intro } from "../features/intro";
import { ProjectsHome } from "../features/projects";
import { Skills } from "../features/skills";
import { Footer, Section, Story, TopBar } from "../shell";

const bodies: Record<SectionId, ComponentType> = {
  intro: Intro,
  projects: ProjectsHome,
  skills: Skills,
  background: Background,
  contact: Contact,
};

export default function Home() {
  return (
    <>
      <TopBar base="#" />
      <Story>
        {sections.map((section) => {
          const Body = bodies[section.id];
          return (
            <Section key={section.id} section={section}>
              <Body />
            </Section>
          );
        })}
        <ContactDock />
      </Story>
      <Footer base="#" />
    </>
  );
}
