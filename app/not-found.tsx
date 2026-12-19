import { notFoundCopy, profile } from "../content";
import { Footer, TopBar } from "../shell";
import { pageMetadata } from "./metadata";
import styles from "./not-found.module.css";

export const metadata = pageMetadata(
  "/404.html",
  `${notFoundCopy.heading} | ${profile.name}`,
  notFoundCopy.description,
);

export default function NotFound() {
  return (
    <>
      <TopBar base="/#" />
      <main id="main" className={styles.page}>
        <h1 tabIndex={-1}>{notFoundCopy.heading}</h1>
        <p>{notFoundCopy.message}</p>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- nothing on the site navigates on the client, so the way home is a plain link */}
        <a className={styles.home} href="/">
          {notFoundCopy.homeLink}
        </a>
      </main>
      <Footer base="/#" />
    </>
  );
}
