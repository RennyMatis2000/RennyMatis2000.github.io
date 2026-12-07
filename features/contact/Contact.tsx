import {
  contactChannels,
  contactFacts,
  contactLinks,
  contactSignOff,
  profile,
  type ContactChannel,
} from "../../content";
import { PageHeading } from "../../shell";
import { EmailIcon, externalLinkAttributes, ProfileMark, ResumeIcon } from "../../ui";
import styles from "./Contact.module.css";

function Arrow({ external }: { readonly external: boolean }) {
  return (
    <svg
      className={styles.arrow}
      data-external={external ? "" : undefined}
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {external ? <path d="M5 11L11 5M6 5h5v5" /> : <path d="M3 8h10M9 4l4 4-4 4" />}
    </svg>
  );
}

function ChannelMark({ kind }: { readonly kind: ContactChannel["kind"] }) {
  return kind === "resume" ? <ResumeIcon /> : <ProfileMark brand={kind} />;
}

function Channel({ channel }: { readonly channel: ContactChannel }) {
  const { kind, name, href, external, note } = channel;
  return (
    <a
      className={styles.channel}
      href={href}
      aria-label={`${name}, ${note}${external ? " (opens in a new tab)" : ""}`}
      {...externalLinkAttributes(external)}
    >
      <span className={styles.mark} aria-hidden="true">
        <ChannelMark kind={kind} />
      </span>
      <span className={styles.words}>
        <span className={styles.name}>{name}</span> <span className={styles.note}>{note}</span>
      </span>
      <Arrow external={external} />
    </a>
  );
}

export function Contact() {
  const { emailMe } = contactLinks;
  const [mailbox, domain] = profile.email.split("@");
  return (
    <div className={styles.contact}>
      <div className={styles.head}>
        <PageHeading title="Contact" owner={profile.name} />
        <p className={styles["sign-off"]}>{contactSignOff}</p>
      </div>
      <div className={styles.grid}>
        <div className={styles.reach}>
          <section className={styles.email} aria-labelledby="contact-email">
            <h2 id="contact-email" className={styles.label}>
              Email
            </h2>{" "}
            <p className={styles.address}>
              {mailbox}@<wbr />
              {domain}
            </p>{" "}
            <a className={styles.button} href={emailMe.href} {...externalLinkAttributes(emailMe.external)}>
              <span aria-hidden="true">
                <EmailIcon />
              </span>
              {emailMe.name}
            </a>
          </section>
          <section aria-labelledby="contact-elsewhere">
            <h2 id="contact-elsewhere" className={styles.label}>
              Elsewhere
            </h2>
            <ul className={styles.channels} role="list">
              {contactChannels.map((channel) => (
                <li key={channel.kind}>
                  <Channel channel={channel} />
                </li>
              ))}
            </ul>
          </section>
        </div>
        <section className={styles.details} aria-labelledby="contact-details">
          <h2 id="contact-details" className={styles.label}>
            Details
          </h2>
          <dl className={styles.facts}>
            {contactFacts.map(({ term, detail }) => (
              <div key={term} className={styles.fact}>
                <dt>{term}</dt>
                <dd>{detail}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}
