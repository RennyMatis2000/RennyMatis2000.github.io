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

const profileMarks = {
  github: { src: "/icons/github-white.svg", width: 24, height: 24 },
  linkedin: { src: "/icons/InBug-White.png", width: 840, height: 779 },
} as const;

/** A profile's white brand mark, for links on the dark theme. */
export function ProfileMark({ brand }: { readonly brand: keyof typeof profileMarks }) {
  const mark = profileMarks[brand];
  return (
    // eslint-disable-next-line @next/next/no-img-element -- public contact marks have intrinsic dimensions and CSS sizes them
    <img src={mark.src} alt="" width={mark.width} height={mark.height} />
  );
}
