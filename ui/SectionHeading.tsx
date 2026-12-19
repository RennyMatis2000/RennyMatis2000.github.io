import type { ReactNode } from "react";

/** A section's opening: an optional small label naming the section, its focusable h2 and an optional lead. */
export function SectionHeading({
  id,
  title,
  label,
  lead,
  className,
  labelClassName,
  headingClassName,
  leadClassName,
}: {
  readonly id: string;
  readonly title: ReactNode;
  readonly label?: string;
  readonly lead?: string;
  readonly className: string | undefined;
  readonly labelClassName?: string | undefined;
  readonly headingClassName: string | undefined;
  readonly leadClassName: string | undefined;
}) {
  return (
    <div className={className}>
      {label !== undefined && label.trim() !== "" && <p className={labelClassName}>{label}</p>}
      <h2 id={id} className={headingClassName} tabIndex={-1}>
        {title}
      </h2>
      {lead !== undefined && lead.trim() !== "" && <p className={leadClassName}>{lead}</p>}
    </div>
  );
}
