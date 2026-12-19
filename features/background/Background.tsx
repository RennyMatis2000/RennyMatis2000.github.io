import type { ReactNode } from "react";
import { education, roles } from "../../content";
import styles from "./Background.module.css";
import { Month } from "./Month";
import {
  BookGlyph,
  BriefcaseGlyph,
  BuildingGlyph,
  CalendarGlyph,
  CapGlyph,
  EntryGlyph,
  MedalGlyph,
  StarGlyph,
} from "./symbols";

const pageEducation = education.filter((entry) => entry.showOnPage);

function Line({
  glyph,
  className,
  children,
}: {
  readonly glyph: ReactNode;
  readonly className: string | undefined;
  readonly children: ReactNode;
}) {
  return (
    <p className={`${styles.line} ${className ?? ""}`}>
      <span className={styles.glyph}>{glyph}</span>
      <span>{children}</span>
    </p>
  );
}

/**
 * Background: the page-visible degrees (QUT IT and UQ Business Management) with their GPA, commendations and dates
 * beside the roles from content/experience.ts newest first, with no timeline. Each entry leads with a black-and-white
 * symbol for its kind of work or study, and each fact under its title leads with a smaller symbol naming what it is:
 * the institution or employer, the majors, the dates, the GPA and each commendation. The two columns share the full
 * content width once the section is at least 52rem wide and stack below that.
 */
export function Background() {
  return (
    <div className={styles.background}>
      <div className={styles.columns}>
        <section className={styles.education} aria-labelledby="background-education">
          <h3 id="background-education" className={styles.subheading}>
            <CapGlyph />
            Education
          </h3>
          <ol className={styles.entries} role="list">
            {pageEducation.map(
              ({ symbol, degree, institution, majors, start, end, expected, showGraduation, gpa, honours }) => (
                <li key={degree} className={styles.entry}>
                  <span className={styles.symbol}>
                    <EntryGlyph name={symbol} />
                  </span>
                  <div className={styles.body}>
                    <h4 className={styles.title}>{degree}</h4>
                    <Line glyph={<BuildingGlyph />} className={styles.organisation}>
                      {institution}
                    </Line>
                    {majors && (
                      <Line glyph={<BookGlyph />} className={styles.detail}>
                        {majors.join(" and ")}
                      </Line>
                    )}
                    <Line glyph={<CalendarGlyph />} className={styles.detail}>
                      {showGraduation ? (
                        <>
                          Started <Month value={start} />, graduated <Month value={end} />
                        </>
                      ) : (
                        <>
                          <Month value={start} /> –{" "}
                          {end ? <Month value={end} /> : expected ? <Month value={expected} /> : null}
                        </>
                      )}
                    </Line>
                    <Line glyph={<StarGlyph />} className={styles.gpa}>
                      GPA {gpa.value}/{gpa.scale}
                    </Line>
                    <ul className={styles.honours}>
                      {honours.map((honour) => (
                        <li key={honour} className={styles.line}>
                          <span className={styles.glyph}>
                            <MedalGlyph />
                          </span>
                          <span>{honour}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              ),
            )}
          </ol>
        </section>
        <section className={styles.roles} aria-labelledby="background-roles">
          <h3 id="background-roles" className={styles.subheading}>
            <BriefcaseGlyph />
            Roles
          </h3>
          <ol className={styles.entries} role="list">
            {roles.map((role) => (
              <li key={role.title} className={styles.entry}>
                <span className={styles.symbol}>
                  <EntryGlyph name={role.symbol} />
                </span>
                <div className={styles.body}>
                  <h4 className={styles.title}>{role.title}</h4>
                  <div className={styles.meta}>
                    <Line glyph={<BuildingGlyph />} className={styles.organisation}>
                      {role.org}
                    </Line>
                    <Line glyph={<CalendarGlyph />} className={`${styles.detail} ${styles.dates}`}>
                      <Month value={role.start} /> – {role.end === "present" ? "Present" : <Month value={role.end} />}
                    </Line>
                  </div>
                  <p className={styles.summary}>{role.summary}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
