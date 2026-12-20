import React from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import "../styles";
import Home from "../app/page";
import { ProjectDetail } from "../features/projects";
import { projects, profile } from "../content";
import { TopBar, SkipLink, Footer } from "../shell";
const root = createRoot(document.body);
let active: string | null = null;
history.scrollRestoration = "manual";
function show() {
  const [route, section] = location.hash.split("/#");
  const project = projects.find((item) => route === "#case/" + item.slug);
  const key = project ? location.hash : "home";
  if (active === key) return;
  active = key;
  const entry = history.state;
  window.scrollTo({ top: 0, behavior: "instant" });
  document.title = project ? project.title + " | " + profile.name : profile.name + " — " + profile.claim;
  flushSync(() =>
    root.render(
      <>
        <SkipLink />
        {project ? (
          <React.Fragment key={key}>
            <TopBar base="#" />
            <main id="main">
              <ProjectDetail project={project} />
            </main>
            <Footer base="#" />
          </React.Fragment>
        ) : (
          <Home />
        )}
      </>,
    ),
  );
  const restore = () => {
    if (active !== key) return;
    if (project && !section) {
      window.scrollTo({ top: entry?.position ?? 0, behavior: "instant" });
      document.querySelector("h1")?.focus({ preventScroll: true });
    } else if (typeof entry?.position === "number") {
      window.scrollTo({ top: entry.position, behavior: "instant" });
    } else if (location.hash) {
      const target = document.getElementById(section ?? location.hash.slice(1));
      target?.scrollIntoView({ behavior: "instant" });
      target?.querySelector<HTMLElement>("h1,h2")?.focus({ preventScroll: true });
    }
  };
  restore();
  requestAnimationFrame(restore);
}
document.addEventListener(
  "click",
  (event) => {
    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- Preserve the original delegated click handler in the byte-matched HTML.
    const a = (event.target as Element)?.closest("a");
    if (!a) return;
    const href = a.getAttribute("href") || "";
    if (href.startsWith("blob:")) a.download = "Renny_Matis_Resume.pdf";
    if (href.startsWith("#case/") || (active !== "home" && href.startsWith("#") && href !== "#main")) {
      history.replaceState({ ...history.state, position: scrollY }, "");
    }
  },
  true,
);
addEventListener("hashchange", show);
show();
