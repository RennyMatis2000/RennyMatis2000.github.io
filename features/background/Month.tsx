import type { YearMonth } from "../../content";

const formatter = new Intl.DateTimeFormat("en-AU", { month: "short", year: "numeric", timeZone: "UTC" });

export function Month({ value }: { readonly value: YearMonth }) {
  return <time dateTime={value}>{formatter.format(new Date(`${value}-01T00:00:00Z`))}</time>;
}
