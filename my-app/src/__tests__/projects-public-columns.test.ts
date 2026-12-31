/**
 * The public and signed-in keys may not read every column of projects, so a
 * read with them must name its columns: `*` or a hidden column fails there.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const src = join(__dirname, "..");
const HIDDEN = /rules_accepted_at|public_code_attested|github_meta/;

// Files that use createClient(), the public-key client.
const files = (readdirSync(src, { recursive: true }) as string[])
  .filter((file) => /\.tsx?$/.test(file) && !file.includes("__tests__"))
  .map((file) => [file, readFileSync(join(src, file), "utf8")])
  .filter(([, code]) => /\bcreateClient\b[^;]*from\s+["']@\/utils\/supabase["']/.test(code));

it("public-key reads of projects name their columns and leave out the hidden ones", () => {
  expect(files.map(([file]) => file)).toContain("components/projects/project-grid.tsx");
  for (const [file, code] of files) {
    const reads = code.match(/\bfrom\s*\(\s*["'`]projects["'`]\s*\)/g) ?? [];
    const selects = [...code.matchAll(/\bfrom\s*\(\s*["'`]projects["'`]\s*\)\s*\.select\s*\(\s*(["'`])([\s\S]*?)\1/g)];
    expect(selects.length, `${file}: follow from("projects") with .select("columns")`).toBe(reads.length);
    // Embedded reads too, e.g. from("teams").select("projects(id, title)"), with one level of nesting.
    const embeds = [...code.matchAll(/\bprojects\s*(?:![\w]+\s*)*\(((?:[^()]|\([^()]*\))*)\)/g)];
    for (const columns of [...selects.map((m) => m[2]), ...embeds.map((m) => m[1])]) expect(columns, file).not.toContain("*");
    if (reads.length || embeds.length) expect(code, file).not.toMatch(HIDDEN);
  }
});
