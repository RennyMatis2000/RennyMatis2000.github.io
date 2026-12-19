"use client";

import { useEffect, useState } from "react";
import { useHydrated } from "../../ui";
import styles from "./Contact.module.css";

type CopyState = "idle" | "copied" | "failed";

const resultShownFor = 2000;
const buttonText: Record<CopyState, string> = { idle: "Copy", copied: "Copied", failed: "Copy failed" };
const announcement: Record<CopyState, string> = {
  idle: "",
  copied: "Email address copied",
  failed: "The email address could not be copied",
};

/**
 * A Copy button beside Contact's address that puts the address on the clipboard and says so, for visitors whose
 * browser opens no mail app from the address link. It renders only once hydrated, because it needs script.
 */
export function CopyEmail({ address }: { readonly address: string }) {
  const hydrated = useHydrated();
  const [state, setState] = useState<CopyState>("idle");

  useEffect(() => {
    if (state === "idle") return undefined;
    const timer = window.setTimeout(() => {
      setState("idle");
    }, resultShownFor);
    return () => {
      window.clearTimeout(timer);
    };
  }, [state]);

  if (!hydrated) return null;

  const copy = () => {
    void Promise.resolve()
      .then(() => navigator.clipboard.writeText(address))
      .then(
        () => {
          setState("copied");
        },
        () => {
          setState("failed");
        },
      );
  };

  return (
    <>
      <button type="button" className={styles.copy} onClick={copy} aria-label="Copy email address" data-copy-email="">
        {buttonText[state]}
      </button>
      <span className={styles.status} role="status">
        {announcement[state]}
      </span>
    </>
  );
}
