import type { CSSProperties } from "react";
import { projects } from "../content";
import { numbered } from "../ui";
import styles from "./ProjectSlider.module.css";
import { Rolling } from "./Rolling";

type SliderStyle = CSSProperties & { readonly "--count": number };

/**
 * The side panel's project slider, for the home page. On a wide screen it sits at the column's foot: a vertical line
 * down which a dot travels from the first project to the last, leaving at the bottom and coming back in at the top as
 * the page loops round, and beside it the number and title of the project in view, which roll up as the page moves
 * on. On a phone it is a thin line under the bar that fills as the page moves through the projects. Both follow the
 * `--projects-position` property that the projects publish through `publishProjectsPosition`. The pips carry the same
 * information for assistive technology, so the slider is hidden from it.
 */
export function ProjectSlider() {
  const count: SliderStyle = { "--count": projects.length };
  return (
    <div className={styles.slider} style={count} aria-hidden="true" data-project-slider="">
      <div className={styles.track} data-slider-track="">
        <span className={styles.run}>
          <span className={styles.dot} data-slider-dot="" />
        </span>
      </div>
      <div className={styles.labels}>
        <Rolling
          items={projects.map(({ slug, title }, index) => ({
            key: slug,
            content: (
              <>
                <span className={styles.count}>
                  {numbered(index)} / {numbered(projects.length - 1)}
                </span>
                <span className={styles.title}>{title}</span>
              </>
            ),
          }))}
        />
      </div>
      <div className={styles.line} data-slider-line="" />
    </div>
  );
}
