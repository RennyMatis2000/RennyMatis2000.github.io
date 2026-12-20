import { contactButtons, contactClosing, profile, profileAvailability } from "../../content";
import { ContactButtonLink } from "../../ui";
import styles from "./Contact.module.css";
import { CopyEmail } from "./CopyEmail";

const directContactButtons = contactButtons.filter(({ kind }) => kind === "email" || kind === "linkedin");

export function Contact() {
  const [mailbox, domain] = profile.email.split("@");
  return (
    <div className={styles.contact}>
      <p className={styles.address}>
        <a className={styles["address-link"]} href={contactClosing.emailHref}>
          {mailbox}@<wbr />
          {domain}
        </a>
        <CopyEmail address={profile.email} />
      </p>
      <ul className={styles.actions} role="list" aria-label={contactClosing.prompt} data-contact-buttons="">
        {directContactButtons.map((button) => (
          <li key={button.kind}>
            <ContactButtonLink
              {...button}
              href={button.kind === "email" ? contactClosing.emailHref : button.href}
              className={styles.button}
              iconClassName={styles["button-icon"]}
            />
          </li>
        ))}
      </ul>
      <p className={styles.availability}>{profileAvailability}</p>
    </div>
  );
}
