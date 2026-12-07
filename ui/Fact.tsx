/**
 * One number the site claims. The number leads and the label follows, so the claim reads as one phrase. With a
 * `source`, the claim is a link to the page in the project repository that proves it; without one, as for a private
 * repository, it is plain text. `ui/` imports no CSS, so the caller's `className` styles it, as it does for `IconLink`.
 */
export function Fact({
  value,
  label,
  source,
  className,
}: {
  readonly value: number;
  readonly label: string;
  readonly source: string | undefined;
  readonly className: string | undefined;
}) {
  const claim = (
    <span>
      <strong>{value}</strong> {label}
    </span>
  );
  if (source === undefined) return <span className={className}>{claim}</span>;
  return (
    <a href={source} className={className}>
      {claim}
    </a>
  );
}
