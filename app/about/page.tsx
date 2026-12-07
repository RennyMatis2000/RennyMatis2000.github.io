import { pageDescriptions } from "../../content";
import { About } from "../../features/about";
import { pageTitle } from "../../shell";
import { pageMetadata } from "../metadata";

export const metadata = pageMetadata("/about/", pageTitle("About"), pageDescriptions.about);

export default function AboutPage() {
  return <About />;
}
