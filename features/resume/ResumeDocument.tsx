import {
  contactLinks,
  education,
  profile,
  profileAvailability,
  projects,
  referees,
  roles,
  siteOrigin,
  skillGroups,
  type YearMonth,
} from "../../content";

export const resumeTitle = `${profile.name} — Resume`;

const monthFormatter = new Intl.DateTimeFormat("en-AU", { month: "long", year: "numeric", timeZone: "UTC" });

function Month({ value }: { readonly value: YearMonth }) {
  return <time dateTime={value}>{monthFormatter.format(new Date(`${value}-01T00:00:00Z`))}</time>;
}

function DateRange({ start, end }: { readonly start: YearMonth; readonly end?: YearMonth | "present" }) {
  return (
    <p>
      <Month value={start} /> – {end && end !== "present" ? <Month value={end} /> : "Present"}
    </p>
  );
}

export function ResumeDocument() {
  return (
    <main>
      <header>
        <h1>{resumeTitle}</h1>
        <p>{profile.claim}</p>
        <p>{profileAvailability}</p>
        <ul className="contact" role="list">
          <li>
            <span className="label">Email:</span> <a href={contactLinks.email.href}>{profile.email}</a>
          </li>
          <li>
            <span className="label">Portfolio Website:</span> <a href={`${siteOrigin}/`}>{siteOrigin}</a>
          </li>
          <li>
            <span className="label">GitHub:</span> <a href={contactLinks.github.href}>{contactLinks.github.href}</a>
          </li>
          <li>
            <span className="label">LinkedIn:</span>{" "}
            <a href={contactLinks.linkedin.href}>{contactLinks.linkedin.href}</a>
          </li>
        </ul>
      </header>
      <section aria-labelledby="profile">
        <h2 id="profile">Profile</h2>
        {profile.intro.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </section>
      <section aria-labelledby="projects">
        <h2 id="projects">Selected projects</h2>
        {projects
          .filter(({ repo, resumeSummary }) => repo.visibility === "public" && resumeSummary)
          .map(({ slug, title, repo, resumeSummary, year }) => (
            <article key={slug}>
              <h3 className="project">
                <a href={repo.url}>{title}</a> <span className="year">{year}</span>
              </h3>
              <p>{resumeSummary}</p>
            </article>
          ))}
      </section>
      <section aria-labelledby="experience">
        <h2 id="experience">Experience</h2>
        {roles.map(({ title, org, unit, start, end, bullets }) => (
          <article key={title}>
            <h3>{title}</h3>
            <div className="employer">
              <p>{org}</p>
              <DateRange start={start} end={end} />
            </div>
            {unit && <p className="unit">{unit}</p>}
            <ul>
              {bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          </article>
        ))}
      </section>
      <section aria-labelledby="skills">
        <h2 id="skills">Skills</h2>
        {skillGroups.map(({ name, items }) => (
          <article key={name} className="skill">
            <h3>{name}</h3>
            <p>{items.join(", ")}</p>
          </article>
        ))}
      </section>
      <section aria-labelledby="education">
        <h2 id="education">Education</h2>
        {education.map(({ degree, institution, majors, start, end, expected, showGraduation, gpa, honours }) => (
          <article key={degree}>
            <h3>{degree}</h3>
            <p>{institution}</p>
            {showGraduation ? (
              <p>
                Started <Month value={start} /> · Graduated <Month value={end} />
              </p>
            ) : (
              <DateRange start={start} end={end} />
            )}
            {expected && (
              <p>
                Expected graduation <Month value={expected} />
              </p>
            )}
            <p>
              {majors && `${majors.join(" and ")} · `}
              GPA {gpa.value.toFixed(3)} out of {gpa.scale.toFixed(3)}
            </p>
            <ul>
              {honours.map((honour) => (
                <li key={honour}>{honour}</li>
              ))}
            </ul>
          </article>
        ))}
      </section>
      <section aria-labelledby="referees">
        <h2 id="referees">Referees</h2>
        {referees.map(({ name, role, org }) => (
          <article key={name}>
            <h3>{name}</h3>
            <p>
              {role}, {org}
            </p>
          </article>
        ))}
        <p className="request">Contact details available on request</p>
      </section>
    </main>
  );
}
