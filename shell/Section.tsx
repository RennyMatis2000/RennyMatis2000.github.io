import type { ReactNode } from "react";
import type { Section as SectionEntry } from "../content";
import { SectionHeading } from "../ui";
import { RevealSection } from "./RevealSection";
import styles from "./Section.module.css";

export function Section({ section, children }: { readonly section: SectionEntry; readonly children: ReactNode }) {
  if (!("title" in section)) {
    return (
      <section id={section.id} className={`${styles.section} ${styles["intro-section"]}`} aria-label={section.label}>
        <div className={styles.inner}>{children}</div>
      </section>
    );
  }
  const headingId = `${section.id}-heading`;
  return (
    <RevealSection id={section.id} className={`${styles.section} ${styles[section.id]}`} label={section.label}>
      <div className={styles.inner}>
        <SectionHeading
          id={headingId}
          title={
            <span>
              {section.title} <em>{section.accent}</em>
            </span>
          }
          label={section.label}
          lead={section.lead}
          className={styles.opening}
          labelClassName={styles.label}
          headingClassName={styles.heading}
          leadClassName={styles.lead}
        />
        {children}
      </div>
    </RevealSection>
  );
}
