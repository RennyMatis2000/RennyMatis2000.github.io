import type { ReactNode } from "react";

export function externalLinkAttributes(external: boolean) {
  return external ? { target: "_blank", rel: "noopener" } : {};
}

/**
 * A link shown as an icon alone. `label` supplies its name and tooltip and must not be blank. An `external` link
 * opens in a new tab and announces that in its name. The decorative icon is hidden from assistive tech, and
 * the caller's `className` sizes the icon and gives the link a box of at least 44 px square.
 */
export function IconLink({
  href,
  label,
  icon,
  className,
  external = false,
}: {
  readonly href: string;
  readonly label: string;
  readonly icon: ReactNode;
  readonly className: string | undefined;
  readonly external?: boolean;
}) {
  if (label.trim() === "") throw new Error(`IconLink to ${href} has no accessible name`);
  const accessibleName = external ? `${label} (opens in a new tab)` : label;
  return (
    <a
      href={href}
      aria-label={accessibleName}
      title={accessibleName}
      {...externalLinkAttributes(external)}
      className={className}
    >
      <span aria-hidden="true">{icon}</span>
    </a>
  );
}
