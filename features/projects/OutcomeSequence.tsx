import type { OutcomeStep } from "../../content";
import { formatFactValue } from "../../ui";
import styles from "./ProjectSlide.module.css";

/** A project's sourced progression, such as Second Earth's 6,470, 21 and 5, on one tabular-numeral baseline. */
export function OutcomeSequence({ sequence }: { readonly sequence: readonly OutcomeStep[] }) {
  return (
    <span className={styles.sequence} data-outcome-sequence="">
      {sequence.map((step) => (
        <span key={step.label} className={styles.step}>
          <span className={styles.value}>{formatFactValue(step.value)}</span>
          <span className={styles.label}>{step.label}</span>
        </span>
      ))}
    </span>
  );
}
