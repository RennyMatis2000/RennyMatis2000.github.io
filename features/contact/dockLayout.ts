import type { SectionId } from "../../content";
import type { DockOptions } from "../../motion/react";

const introId: SectionId = "intro";
const contactId: SectionId = "contact";
const avoidedSections: readonly SectionId[] = ["projects", "skills", "background"];
const avoidedRegionsSelector = avoidedSections.map((id) => `#${id}`).join(", ");
const avoidedItemsSelector =
  "h2, p, [data-row-controls], [data-card] h3, figcaption, [data-card] ol, [data-actions], [aria-labelledby=skills-by-project], #background li";

/** Page layout rules for the floating Email and Resume dock. */
export const contactDock: DockOptions = {
  watch: "screen and (height >= 32rem) and (forced-colors: none)",
  layout(rem) {
    const after = document.getElementById(introId);
    const before = document.getElementById(contactId);
    if (!after || !before) return undefined;
    const fits = innerWidth >= 18 * rem && innerHeight >= 32 * rem;
    const inset = document.querySelector("header")?.offsetHeight ?? 0;
    const cue = innerWidth < 64 * rem ? (document.querySelector("[data-projects-cue]") ?? undefined) : undefined;
    const avoid = Array.from(document.querySelectorAll(avoidedRegionsSelector), (region) => ({
      region,
      items: Array.from(region.querySelectorAll(avoidedItemsSelector)),
    }));
    return { fits, inset, after, before, cue, avoid };
  },
};
