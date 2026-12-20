import {
  contactButtons,
  introCredentialsCopy,
  profile,
  profileAvailability,
  projects,
  type Project,
} from "../../content";
import { SectionLink } from "../../shell";
import { ContactButtonLink, LinkArrow } from "../../ui";
import { CoverPicture } from "./CoverPicture";
import { CoverMotion } from "./CoverMotion";
import styles from "./Intro.module.css";
import { ProjectFigures } from "./ProjectFigures";

const [firstName, ...restName] = profile.name.split(" ");
const secondName = restName.join(" ");

/**
 * The opening: the drawing, the owner's name, claim and availability, Explore my work, the contact buttons and the
 * Degree and Stack credentials, with the projects' headline figures along the bottom of the wide cover.
 */
export function Intro({ projectList = projects }: { readonly projectList?: readonly Project[] } = {}) {
  const credentialCells = [introCredentialsCopy.degree, introCredentialsCopy.stack];

  return (
    <div className={styles.stage}>
      <div className={styles.intro} data-intro-grid="">
        <div className={styles["art-slot"]} data-cover-slot="">
          <div className={styles.travel}>
            <CoverPicture />
          </div>
        </div>
        <div className={styles.text} data-intro-text="">
          <h1 className={styles.name} tabIndex={-1}>
            <span className={styles["name-line"]}>{firstName}</span>
            {secondName !== "" && (
              <>
                {" "}
                <span className={styles["name-line"]}>{secondName}</span>
              </>
            )}
          </h1>
          <p className={styles.claim} data-intro-claim="">
            {profile.claim}
          </p>
          <p className={styles.availability} data-intro-availability="">
            {profileAvailability}
          </p>
          <SectionLink sectionId="projects" className={styles.explore} data-explore="">
            <span>Explore my work</span>
            <LinkArrow direction="down" />
          </SectionLink>
          <ul className={styles.links} role="list" data-intro-links="">
            {contactButtons.map(({ kind, label, accessibleName, href, external }) => (
              <li key={kind}>
                <ContactButtonLink
                  kind={kind}
                  href={href}
                  label={label}
                  accessibleName={accessibleName}
                  external={external}
                  className={styles.button}
                  iconClassName={styles["button-icon"]}
                />
              </li>
            ))}
          </ul>
          <ul className={styles.credentials} role="list" data-intro-credentials="">
            {credentialCells.map(({ id, label, headline, detail }) => (
              <li key={id} className={styles["credential-cell"]}>
                <SectionLink className={styles["credential-link"]} sectionId={id}>
                  <span className={styles["credential-label"]}>{label}</span>
                  <span className={styles["credential-headline"]}>{headline}</span>
                  <span className={styles["credential-detail"]}>{detail}</span>
                </SectionLink>
              </li>
            ))}
          </ul>
        </div>
        <ProjectFigures projectList={projectList} />
        <CoverMotion />
      </div>
    </div>
  );
}
