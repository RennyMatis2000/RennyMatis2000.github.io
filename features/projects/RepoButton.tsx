import type { Project } from "../../content";
import { externalLinkAttributes, LinkArrow, ProfileMark } from "../../ui";
import styles from "./RepoButton.module.css";

function Lock() {
  return (
    <svg
      className={styles.lock}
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
      <path d="M4 7.5h8v6H4zM5 7.5V5a3 3 0 0 1 6 0v2.5" />
    </svg>
  );
}

/**
 * Shared repository link or private-repository notice used on both project chapters and static project detail pages.
 */
export function RepoButton({
  title,
  repo,
  label = "View repository on GitHub",
}: Pick<Project, "title" | "repo"> & { readonly label?: string }) {
  if (repo.visibility === "private") {
    return (
      <p className={styles["repo-private"]}>
        <Lock />
        Private repository
      </p>
    );
  }
  return (
    <a
      className={styles["repo-link"]}
      href={repo.url}
      aria-label={`View repository on GitHub for ${title} (opens in a new tab)`}
      {...externalLinkAttributes(true)}
    >
      <span className={styles["gh-icon"]} aria-hidden="true">
        <ProfileMark brand="github" />
      </span>
      <span>{label}</span>
      <LinkArrow direction="out" />
    </a>
  );
}
