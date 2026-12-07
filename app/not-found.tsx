import Link from "next/link";
import { notFoundCopy, pageDescriptions, profile } from "../content";
import { pageMetadata } from "./metadata";
import styles from "./not-found.module.css";

export const metadata = pageMetadata(
  "/404.html",
  `${notFoundCopy.heading} | ${profile.name}`,
  pageDescriptions.notFound,
);

export default function NotFound() {
  return (
    <>
      <h1 tabIndex={-1}>{notFoundCopy.heading}</h1>
      <p>{notFoundCopy.message}</p>
      <Link className={styles.home} href="/">
        {notFoundCopy.homeLink}
      </Link>
    </>
  );
}
