import styles from "./PageHeading.module.css";

/**
 * A page's h1 with the site owner's name beside it after a thin rule, so the page says whose site it is even with the
 * side panel folded away. The h1 takes focus when a menu link opens the page.
 */
export function PageHeading({ title, owner }: { readonly title: string; readonly owner: string }) {
  return (
    <div className={styles.head}>
      <h1 tabIndex={-1}>{title}</h1>
      <p className={styles.owner} data-page-owner="">
        {owner}
      </p>
    </div>
  );
}
