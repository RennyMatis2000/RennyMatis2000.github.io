import { contactButtons, copyrightLine, profile, sections } from "../content";
import { ContactButtonLink } from "../ui";
import { SectionLink } from "./SectionLink";
import styles from "./Footer.module.css";

const [intro, ...linked] = sections;

/** Keeps navigation, contact links and the resume available at the end of every page. */
export function Footer({ base }: { readonly base: "#" | "/#" }) {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.row}>
          <SectionLink className={styles.name} base={base} sectionId={intro.id}>
            {profile.name}
          </SectionLink>
          <nav aria-label="Footer">
            <ul className={styles.links} role="list">
              {linked.map(({ id, label }) => (
                <li key={id}>
                  <SectionLink className={styles.link} base={base} sectionId={id}>
                    {label}
                  </SectionLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className={styles.bottom}>
          <ul className={styles.contacts} role="list" aria-label="Contact links" data-footer-links="">
            {contactButtons.map((button) => (
              <li key={button.kind}>
                <ContactButtonLink {...button} className={styles.contact} iconClassName={styles.icon} />
              </li>
            ))}
          </ul>
          <p className={styles.copyright}>{copyrightLine}</p>
        </div>
      </div>
    </footer>
  );
}
