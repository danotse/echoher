// Anonymous names look like her-7c1a (CLAUDE.md §7): "her-" + 4 random hex characters.
export function generateHandle(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(2));
  return `her-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}
