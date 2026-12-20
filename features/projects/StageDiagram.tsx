import type { StageGate } from "../../content";
import styles from "./StageDiagram.module.css";

function DownArrowHead({ className }: { readonly className: string | undefined }) {
  return (
    <svg className={className} viewBox="0 0 8 6" width="8" height="6" fill="none" aria-hidden="true" focusable="false">
      <path d="M1 1L4 4.8L7 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  );
}

function RightArrow({ className, strokeWidth = 1.2 }: { readonly className?: string; readonly strokeWidth?: number }) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 10"
      width="16"
      height="10"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <line x1="0" y1="5" x2="13.5" y2="5" stroke="currentColor" strokeWidth={strokeWidth} />
      <path
        d="M10.5 1.8L14.2 5L10.5 8.2"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

/** Vertical spine marker and downward connector for one stage in the four-stage architecture diagram. */
export function StageRail({ last }: { readonly last: boolean }) {
  return (
    <div className={styles.rail} aria-hidden="true">
      <svg className={styles["rail-node"]} viewBox="0 0 10 10" width="10" height="10" focusable="false">
        <rect width="10" height="10" fill="currentColor" />
      </svg>
      {!last && (
        <div className={styles["rail-conn"]}>
          <span className={styles["rail-conn-stem"]} />
          <DownArrowHead className={styles["rail-conn-head"]} />
        </div>
      )}
    </div>
  );
}

/** Unboxed three-step validation gate and hairline retry loop inside a stage row. */
export function GateDiagram({ gate }: { readonly gate: StageGate }) {
  const summary = `${gate.steps.join(" to ")}. ${gate.retry} (from ${gate.steps[1]} back to ${gate.steps[0]})`;
  return (
    <div className={styles["gate-diagram"]} role="group" aria-label={summary}>
      <div className={styles["gate-flow"]}>
        <span className={styles["gate-tok"]}>{gate.steps[0]}</span>
        <RightArrow className={styles["gate-arr"]} />
        <span className={`${styles["gate-tok"]} ${styles["gate-validate"]}`}>{gate.steps[1]}</span>
        <RightArrow className={styles["gate-arr"]} />
        <span className={styles["gate-tok"]}>{gate.steps[2]}</span>
      </div>
      <div className={styles["gate-retry-row"]}>
        <svg
          className={styles["gate-retry-svg"]}
          viewBox="0 0 112 16"
          width="112"
          height="16"
          fill="none"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M100 1V11H18V3" stroke="currentColor" strokeWidth="1.2" />
          <path d="M14.8 6L18 2.2L21.2 6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="square" />
        </svg>
        <span className={styles["gate-retry-label"]}>{gate.retry}</span>
      </div>
    </div>
  );
}
