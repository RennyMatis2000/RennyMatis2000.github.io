/**
 * Where a link takes the reader: out of the page to another site or a document, forward to a page, back, or down the
 * page to a later section.
 */
export type LinkArrowDirection = "out" | "forward" | "back" | "down";

const paths: Record<LinkArrowDirection, string> = {
  out: "M4 12l8-8M5 4h7v7",
  forward: "M2.5 8h11M9 3.5l4.5 4.5L9 12.5",
  back: "M13.5 8h-11M7 3.5L2.5 8 7 12.5",
  down: "M8 2.5v11M3.5 9l4.5 4.5L12.5 9",
};

/**
 * The arrow drawn in the current text colour beside a link's words to show that the link leaves the page, or moves down
 * it. It is hidden from assistive tech, since the link's name says where it goes. The global stylesheet sizes it to the text
 * and nudges it on hover through `data-link-arrow`.
 */
export function LinkArrow({ direction }: { readonly direction: LinkArrowDirection }) {
  return (
    <svg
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
      data-link-arrow={direction}
    >
      <path d={paths[direction]} />
    </svg>
  );
}
