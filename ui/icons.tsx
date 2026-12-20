/** A page with a folded corner and three lines of text, drawn in the current text colour. */
export function ResumeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
    >
      <path d="M14 2H6v20h12V6z" />
      <path d="M14 2v4h4" />
      <path d="M9 11h6M9 14h6M9 17h4" />
    </svg>
  );
}

/** A closed envelope, drawn in the current text colour. */
export function EmailIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
    >
      <path d="M3 5h18v14H3z" />
      <path d="M3 6l9 7 9-7" />
    </svg>
  );
}

/** A sun icon for switching to the light theme, drawn in the current text colour. */
export function SunIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

/** A crescent moon icon for switching to the dark theme, drawn in the current text colour. */
export function MoonIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z" />
    </svg>
  );
}

const profileMarks = {
  github: { src: "/icons/github-white.svg", width: 24, height: 24 },
  linkedin: { src: "/icons/InBug-White.png", width: 840, height: 779 },
} as const;

/** A profile's official brand mark, styled by its container's surface token in either theme. */
export function ProfileMark({ brand }: { readonly brand: keyof typeof profileMarks }) {
  const mark = profileMarks[brand];
  return (
    // eslint-disable-next-line @next/next/no-img-element -- public contact marks have intrinsic dimensions and CSS sizes them
    <img src={mark.src} alt="" width={mark.width} height={mark.height} />
  );
}
