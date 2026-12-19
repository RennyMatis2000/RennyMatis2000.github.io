import type { ReactNode } from "react";
import { externalLinkAttributes } from "./IconLink";
import { EmailIcon, ProfileMark, ResumeIcon } from "./icons";
import { LinkArrow } from "./LinkArrow";

/** The supported contact destination kinds, each mapped to its decorative icon. */
export type ContactLinkKind = "email" | "linkedin" | "github" | "resume";

const icons: Record<ContactLinkKind, () => ReactNode> = {
  email: () => <EmailIcon />,
  linkedin: () => <ProfileMark brand="linkedin" />,
  github: () => <ProfileMark brand="github" />,
  resume: () => <ResumeIcon />,
};

const leavesPage: Record<ContactLinkKind, boolean> = { email: false, linkedin: true, github: true, resume: true };

/**
 * A uniform contact link button showing `[icon] [label]`, plus an outward arrow for the kinds that leave the page
 * (LinkedIn, GitHub and the resume, not email), with an explicit accessible name and
 * `target="_blank" rel="noopener"` when `external` is true. `ui/` imports no CSS, so the caller's `className` and
 * `iconClassName` style the button and its icon to a touch target of at least 44 px.
 */
export function ContactButtonLink({
  kind,
  href,
  label,
  accessibleName,
  external = false,
  className,
  iconClassName,
}: {
  readonly kind: ContactLinkKind;
  readonly href: string;
  readonly label: string;
  readonly accessibleName: string;
  readonly external?: boolean;
  readonly className: string | undefined;
  readonly iconClassName: string | undefined;
}) {
  if (label.trim() === "" || accessibleName.trim() === "") {
    throw new Error(`ContactButtonLink to ${href} must have both a visible label and an accessible name`);
  }
  const renderIcon = icons[kind];
  return (
    <a href={href} aria-label={accessibleName} {...externalLinkAttributes(external)} className={className}>
      <span className={iconClassName} aria-hidden="true">
        {renderIcon()}
      </span>
      <span>{label}</span>
      {leavesPage[kind] && <LinkArrow direction="out" />}
    </a>
  );
}
