import type { ReactNode } from "react";
import type { Url } from "../../content";
import { externalLinkAttributes, LinkArrow } from "../../ui";
import styles from "./ProjectButton.module.css";

type Destination =
  | { readonly action: "repository"; readonly href: Url }
  | { readonly action: "demonstration"; readonly href: `/${string}` };

export function ProjectLink({
  action,
  href,
  icon,
  label,
  accessibleName,
}: Destination & {
  readonly icon: ReactNode;
  readonly label: string;
  readonly accessibleName: string;
}) {
  const external = action === "repository";
  return (
    <a
      className={styles.link}
      data-action={action}
      href={href}
      aria-label={external ? `${accessibleName} (opens in a new tab)` : accessibleName}
      {...externalLinkAttributes(external)}
    >
      <span className={styles.icon} aria-hidden="true">
        {icon}
      </span>
      <span>{label}</span>
      <LinkArrow direction={external ? "out" : "forward"} />
    </a>
  );
}
