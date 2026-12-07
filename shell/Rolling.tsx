import type { CSSProperties, ReactNode } from "react";
import styles from "./Rolling.module.css";

type RollingStyle = CSSProperties & { readonly "--roll-count": number };
type LayerStyle = CSSProperties & { readonly "--roll-layer": number };

/** One label in a `Rolling` stack: `key` names it, and `content` is what it shows. */
export type RollingItem = { readonly key: string; readonly content: ReactNode };

/**
 * A box as tall as its tallest label that shows one label at a time: the one at `--roll-position`, a fractional index
 * set on an ancestor. As that position moves on, the labels roll up through the box, and past the last one the first
 * comes back in from below. Each label carries `data-roll-item` with its key.
 */
export function Rolling({ items }: { readonly items: readonly RollingItem[] }) {
  const count: RollingStyle = { "--roll-count": items.length };
  return (
    <div className={styles.roll} style={count}>
      {items.map(({ key, content }, index) => {
        const layer: LayerStyle = { "--roll-layer": index };
        return (
          <div key={key} className={styles.item} style={layer} data-roll-item={key}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
