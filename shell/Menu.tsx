"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./Menu.module.css";
import { useLeave } from "./PageFade";
import { isCurrent, pages } from "./pages";

/** The site menu: one link per page, in the same order everywhere, with the current page marked by aria-current. */
export function Menu() {
  const pathname = usePathname();
  const leave = useLeave();
  return (
    <nav aria-label="Main">
      <ul className={styles.list}>
        {pages.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              className={styles.link}
              aria-current={isCurrent(href, pathname) ? "page" : undefined}
              onNavigate={(event) => leave(event, href)}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
