import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { SectionHeading } from "./SectionHeading";

afterEach(cleanup);

test("renders a focusable h2 with the section name and one lead paragraph, with no label above it", () => {
  const { container } = render(
    <SectionHeading
      id="projects-heading"
      title="Projects"
      lead="Software projects across AI engineering, data and full-stack development."
      className="opening"
      headingClassName="heading"
      leadClassName="lead"
    />,
  );

  const wrapper = container.firstElementChild;
  const heading = screen.getByRole("heading", { level: 2, name: "Projects" });
  const lead = screen.getByText("Software projects across AI engineering, data and full-stack development.");

  expect(heading.id).toBe("projects-heading");
  expect(heading.getAttribute("tabindex")).toBe("-1");
  expect(wrapper?.children.length).toBe(2);
  expect(wrapper?.firstElementChild).toBe(heading);
  expect(wrapper?.lastElementChild).toBe(lead);
  expect(lead.tagName).toBe("P");
});

test.each([undefined, "", "   "])("renders only the h2 when lead is %j", (lead) => {
  const { container } = render(
    <SectionHeading
      id="skills-heading"
      title="Skills"
      lead={lead}
      className="opening"
      headingClassName="heading"
      leadClassName="lead"
    />,
  );

  const wrapper = container.firstElementChild;
  const heading = screen.getByRole("heading", { level: 2, name: "Skills" });

  expect(heading.id).toBe("skills-heading");
  expect(heading.getAttribute("tabindex")).toBe("-1");
  expect(wrapper?.children.length).toBe(1);
  expect(wrapper?.firstElementChild).toBe(heading);
});

test("puts the section label above the h2 when one is given", () => {
  const { container } = render(
    <SectionHeading
      id="background-heading"
      title="My path into IT."
      label="Background"
      lead="HR, hospitality and property management."
      className="opening"
      labelClassName="label"
      headingClassName="heading"
      leadClassName="lead"
    />,
  );

  const wrapper = container.firstElementChild;
  const heading = screen.getByRole("heading", { level: 2, name: "My path into IT." });
  const label = screen.getByText("Background");

  expect(wrapper?.children.length).toBe(3);
  expect(wrapper?.firstElementChild).toBe(label);
  expect(label.tagName).toBe("P");
  expect(label.className).toBe("label");
  expect(label.nextElementSibling).toBe(heading);
});
