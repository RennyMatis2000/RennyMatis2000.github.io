import { movedCopy } from "../../content";
import { movedMetadata, movedTo } from "../metadata";

const section = movedTo("contact");

export const metadata = movedMetadata("contact");

export default function ContactPage() {
  return (
    <>
      <meta httpEquiv="refresh" content={`0; url=${section.href}`} />
      <main id="main">
        <p>
          {movedCopy} <a href={section.href}>{section.label}</a>
        </p>
      </main>
    </>
  );
}
