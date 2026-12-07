import { pageDescriptions } from "../../content";
import { Contact } from "../../features/contact";
import { pageTitle } from "../../shell";
import { pageMetadata } from "../metadata";

export const metadata = pageMetadata("/contact/", pageTitle("Contact"), pageDescriptions.contact);

export default function ContactPage() {
  return <Contact />;
}
