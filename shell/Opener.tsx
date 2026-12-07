import { contactLinks, profile, profileAvailability } from "../content";
import { EmailIcon, IconLink, ProfileMark, ResumeIcon } from "../ui";
import styles from "./Opener.module.css";

const icons = [
  ...(["github", "linkedin"] as const).map((brand) => ({
    ...contactLinks[brand],
    icon: <ProfileMark brand={brand} />,
  })),
  { ...contactLinks.resume, icon: <ResumeIcon /> },
  { ...contactLinks.email, icon: <EmailIcon /> },
];

/** The project statement, a short summary, availability and four contact links. */
export function Opener() {
  return (
    <div className={styles.opener}>
      <p className={styles.claim}>{profile.claim}</p>
      <p className={styles.summary}>{profile.summary}</p>
      <p className={styles.where}>{profileAvailability}</p>
      <ul className={styles.links} role="list">
        {icons.map(({ name, href, icon, external }) => (
          <li key={name}>
            <IconLink className={styles.link} href={href} label={name} icon={icon} external={external} />
          </li>
        ))}
      </ul>
    </div>
  );
}
