import { contactLinks, profile, sections } from "../content";
import { TopBarClient } from "./TopBarClient";

const [intro, ...linked] = sections;
const navLinks = linked.map(({ id, label }) => ({ id, label }));
const resumeLink = {
  href: contactLinks.resume.href,
  label: contactLinks.resume.label,
  accessibleName: contactLinks.resume.accessibleName,
};

/**
 * The sticky bar over the page: selects the owner's name, section links and resume metadata on the server and passes
 * plain navigation props to `TopBarClient`, keeping the full `content/` module out of the client bundle.
 */
export function TopBar({ base }: { readonly base: "#" | "/#" }) {
  return (
    <TopBarClient
      base={base}
      siteTitle={profile.name}
      introId={intro.id}
      links={navLinks}
      resume={resumeLink}
      menuLabel="Menu"
      navLabel="Sections"
    />
  );
}
