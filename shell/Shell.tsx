import type { ReactNode } from "react";
import { startFitCheck } from "./fitLayout";
import { FadeProvider, PageFade } from "./PageFade";
import { Panel } from "./Panel";
import styles from "./Shell.module.css";

/** Keeps the panel and menu mounted across page changes. */
export function Shell({ children }: { readonly children: ReactNode }) {
  return (
    <FadeProvider>
      <div className={styles.shell}>
        <Panel />
        <PageFade>{children}</PageFade>
        <div aria-hidden="true" className={styles.probe} data-fit-probe="" />
        <script dangerouslySetInnerHTML={{ __html: `(${startFitCheck.toString()})();` }} />
      </div>
    </FadeProvider>
  );
}
