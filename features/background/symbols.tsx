import type { ReactNode } from "react";
import type { EntrySymbol } from "../../content";

function Glyph({ children }: { readonly children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

const entryShapes: Readonly<Record<EntrySymbol, ReactNode>> = {
  laptop: (
    <>
      <rect x="4" y="5" width="16" height="11" rx="1.5" />
      <path d="M2,19h20" />
    </>
  ),
  people: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5,20c.5,-3.5,3.2,-6,6.5,-6s6,2.5,6.5,6" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M16.5,14c2.7,.2,4.6,2.3,5,5" />
    </>
  ),
  code: <path d="M8,7l-5,5,5,5M16,7l5,5,-5,5M14,4l-4,16" />,
  key: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="M11,12l9,-9M16,7l3,3M13.5,9.5l2,2" />
    </>
  ),
  utensils: <path d="M4,3v5a3,3,0,0,0,6,0V3M7,3v18M17,21V3c-2,1.5,-3,4,-3,7v3h3" />,
  clipboard: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9,2h6v4H9zM9,10h6M9,14h6M9,18h3" />
    </>
  ),
};

/** The symbol for a role or degree's kind of work or study. */
export function EntryGlyph({ name }: { readonly name: EntrySymbol }) {
  return <Glyph>{entryShapes[name]}</Glyph>;
}

/** A mortarboard, for the Education column. */
export function CapGlyph() {
  return (
    <Glyph>
      <path d="M2,9l10,-5,10,5,-10,5zM6,11v5c0,1.5,2.7,3,6,3s6,-1.5,6,-3v-5M22,9v6" />
    </Glyph>
  );
}

/** A briefcase, for the Roles column. */
export function BriefcaseGlyph() {
  return (
    <Glyph>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M9,7V4h6v3M3,13h18" />
    </Glyph>
  );
}

/** An office block, for an institution or employer. */
export function BuildingGlyph() {
  return (
    <Glyph>
      <rect x="5" y="3" width="14" height="18" rx="1" />
      <path d="M9,7h1M14,7h1M9,11h1M14,11h1M9,15h1M14,15h1M10,21v-3h4v3" />
    </Glyph>
  );
}

/** An open book, for a degree's majors. */
export function BookGlyph() {
  return (
    <Glyph>
      <path d="M3,5h6a3,3,0,0,1,3,3v12a2,2,0,0,0,-2,-2H3zM21,5h-6a3,3,0,0,0,-3,3v12a2,2,0,0,1,2,-2h7z" />
    </Glyph>
  );
}

/** A calendar page, for dates. */
export function CalendarGlyph() {
  return (
    <Glyph>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3,10h18M8,3v4M16,3v4" />
    </Glyph>
  );
}

/** A five-pointed star, for a GPA. */
export function StarGlyph() {
  return (
    <Glyph>
      <path d="M12,3l2.8,5.7,6.2,.9,-4.5,4.4,1.1,6.2,-5.6,-2.9,-5.6,2.9,1.1,-6.2L3,9.6l6.2,-.9z" />
    </Glyph>
  );
}

/** A medal on a ribbon, for a commendation. */
export function MedalGlyph() {
  return (
    <Glyph>
      <circle cx="12" cy="9" r="6" />
      <path d="M8.5,14,7,22l5,-3,5,3,-1.5,-8" />
    </Glyph>
  );
}
