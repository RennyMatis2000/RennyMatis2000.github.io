/** A zero-based position as the site numbers its projects: two digits, counting from 01. */
export function numbered(index: number): string {
  return String(index + 1).padStart(2, "0");
}
