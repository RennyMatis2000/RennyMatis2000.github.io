import { contactLinks } from "../../content";
import { ContactButtonLink } from "../../ui";
import styles from "./ContactDock.module.css";
import { DockFrame } from "./DockFrame";

export function ContactDock() {
  return (
    <DockFrame className={styles.dock}>
      {[contactLinks.email, contactLinks.resume].map((button) => (
        <ContactButtonLink key={button.kind} {...button} className={styles.link} iconClassName={styles.icon} />
      ))}
    </DockFrame>
  );
}
