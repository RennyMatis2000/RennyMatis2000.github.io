import { movedCopy } from "../../content";
import { movedMetadata, movedTo } from "../metadata";

const section = movedTo("background");

export const metadata = movedMetadata("background");

export default function AboutPage() {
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
