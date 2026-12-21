import {
  contactLinks,
  education,
  profile,
  profileAvailability,
  projects,
  referees,
  resumeProfiles,
  roles,
  siteOrigin,
  skillGroups,
  type Role,
  type YearMonth,
} from "../../content";

export const resumeTitle = `${profile.name} - Resume`;

const monthFormatter = new Intl.DateTimeFormat("en-AU", { month: "long", year: "numeric", timeZone: "UTC" });

function Month({ value }: { readonly value: YearMonth }) {
  return <time dateTime={value}>{monthFormatter.format(new Date(`${value}-01T00:00:00Z`))}</time>;
}

function DateRange({ start, end }: { readonly start: YearMonth; readonly end?: YearMonth | "present" }) {
  return (
    <span className="dates">
      <Month value={start} /> to {end && end !== "present" ? <Month value={end} /> : "Present"}
    </span>
  );
}

function Experience({ role }: { readonly role: Role }) {
  const { title, org, unit, start, end, bullets, resumePlacement } = role;
  return (
    <article>
      <div className="entry">
        <h3>{title}</h3>
        <span>{org}</span>
        <DateRange start={start} end={end} />
      </div>
      {unit && <p className="unit">{unit}</p>}
      {resumePlacement !== "brief" && (
        <ul>
          {bullets.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      )}
    </article>
  );
}

type ResumeProps = { readonly variant?: keyof typeof resumeProfiles };

export function ResumeDocument({ variant = "software" }: ResumeProps) {
  const focus = resumeProfiles[variant];
  const technicalSkills = skillGroups
    .filter(({ name }) => name !== "Professional skills")
    .sort((a, b) => Number(b.name === focus.firstSkillGroup) - Number(a.name === focus.firstSkillGroup));
  return (
    <main>
      <header>
        <h1>{profile.name}</h1>
        <p className="headline">{focus.claim}</p>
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
        <p>{focus.summary}</p>
      </section>
      <section aria-labelledby="skills">
        <h2 id="skills">Technical skills</h2>
        {technicalSkills.map(({ name, items }) => (
          <p key={name}>
            <strong>{name}</strong> · {items.join(", ")}
          </p>
        ))}
      </section>
      <section aria-labelledby="education">
        <h2 id="education">Education</h2>
        {education.map(({ degree, institution, majors, start, end, expected, showGraduation, gpa, honours }) => (
          <article key={degree}>
            <h3>{degree}</h3>
            <p>
              {institution} ·{" "}
              {showGraduation ? (
                <>
                  Started <Month value={start} /> · Graduated <Month value={end} />
                </>
              ) : expected ? (
                <>
                  Expected graduation <Month value={expected} />
                </>
              ) : (
                <DateRange start={start} end={end} />
              )}
            </p>
            <p>
              {majors && `${majors.join(" and ")} · `}GPA {gpa.value}/{gpa.scale}
            </p>
            {honours.map((honour) => (
              <p key={honour}>{honour}</p>
            ))}
          </article>
        ))}
      </section>
      <section aria-labelledby="experience">
        <h2 id="experience">Relevant experience</h2>
        {roles
          .filter((role) => role.resumePlacement === "relevant")
          .map((role) => (
            <Experience key={role.title} role={role} />
          ))}
      </section>
      <section aria-labelledby="projects">
        <h2 id="projects">Selected projects</h2>
        {focus.projects.map((slug) => {
          const project = projects.find((entry) => entry.slug === slug);
          if (!project?.resumeSummary || project.repo.visibility !== "public") {
            throw new Error(`Missing public resume project: ${slug}`);
          }
          return (
            <article key={slug}>
              <h3>
                <a href={project.repo.url}>{project.title}</a>
              </h3>
              <p>{project.resumeSummary}</p>
            </article>
          );
        })}
      </section>
      <section aria-labelledby="employment">
        <h2 id="employment">Other employment</h2>
        {roles
          .filter((role) => role.resumePlacement !== "relevant")
          .map((role) => (
            <Experience key={role.title} role={role} />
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
        <p>Contact details available on request</p>
      </section>
    </main>
  );
}
