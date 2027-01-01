import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const eslint = new ESLint();

const IMPORT_RULES = ["no-restricted-imports", "no-restricted-syntax"];
const IGNORED = "ignored file";

/** Lints a virtual file and returns the import rules it breaks. */
async function violations(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  if (!result) throw new Error(`${filePath} was not linted`);

  const fatalError = result.messages.find((message) => message.fatal);
  if (fatalError) throw new Error(fatalError.message);

  return result.messages
    .map((message) => message.ruleId ?? IGNORED)
    .filter((rule) => IMPORT_RULES.includes(rule) || rule === IGNORED);
}

const importing = (path: string) => `import { x } from "${path}";\nx();\n`;
const importingInAstro = (path: string) => `---\n${importing(path)}---\n`;

describe("dependency direction", () => {
  it.each([
    ["src/domain/a.ts", "./b"],
    ["src/domain/search/a.ts", "../level"],
    ["src/domain/a.test.ts", "vitest"],
    ["src/content/a.ts", "../domain/b"],
    ["src/content/a.ts", "zod"],
    ["src/islands/A.tsx", "../content/b"],
    ["src/islands/A.tsx", "preact/hooks"],
    ["src/worker/a.ts", "../domain/b"],
    ["src/worker/a.ts", "zod"],
    ["src/worker/a.ts", "../content/schema"],
  ])("%s can import %s", async (filePath, path) => {
    expect(await violations(filePath, importing(path))).toEqual([]);
  });

  it.each([
    ["src/domain/a.ts", "../content/b"],
    ["src/domain/a.ts", "../content"],
    ["src/domain/search/a.ts", "../../islands/B"],
    ["src/domain/a.ts", "zod"],
    ["src/domain/a.ts", "preact"],
    ["src/domain/a.ts", "astro:content"],
    ["src/domain/a.ts", "node:fs"],
    ["src/domain/a.ts", "vitest"],
    ["src/domain/a.test.ts", "../content/b"],
    ["src/domain/a.test.ts", "zod"],
    ["src/content/a.ts", "../pages/b"],
    ["src/content/a.ts", "../components/B.astro"],
    ["src/content/a.ts", "../islands/B"],
    ["src/content/a.ts", "../worker/b"],
    ["src/islands/A.tsx", "../pages/b"],
    ["src/islands/A.tsx", "../worker/b"],
    ["src/worker/a.ts", "../components/B.astro"],
    ["src/worker/a.ts", "../islands/B"],
    ["src/worker/a.ts", "../pages/b"],
  ])("%s cannot import %s", async (filePath, path) => {
    expect(await violations(filePath, importing(path))).toEqual([
      "no-restricted-imports",
    ]);
  });

  it.each([
    ["src/components/A.astro", "../content/b"],
    ["src/components/A.astro", "../islands/B"],
    ["src/pages/a.astro", "../components/B.astro"],
    ["src/pages/pays/a.astro", "../../content/b"],
  ])("%s can import %s", async (filePath, path) => {
    expect(await violations(filePath, importingInAstro(path))).toEqual([]);
  });

  it.each([
    ["src/components/A.astro", "../pages/b"],
    ["src/components/A.astro", "../worker/b"],
    ["src/pages/a.astro", "../worker/b"],
  ])("%s cannot import %s", async (filePath, path) => {
    expect(await violations(filePath, importingInAstro(path))).toEqual([
      "no-restricted-imports",
    ]);
  });

  it("forbids dynamic imports in domain", async () => {
    expect(
      await violations("src/domain/a.ts", `await import("../content/b");\n`),
    ).toEqual(["no-restricted-syntax"]);
  });
});

describe("imports forbidden everywhere", () => {
  it.each(["astro/zod", "astro:schema", "@preact/signals"])(
    "rejects %s",
    async (path) => {
      const code = importing(path);
      for (const layer of ["content", "islands", "worker"]) {
        expect(await violations(`src/${layer}/a.ts`, code)).toEqual([
          "no-restricted-imports",
        ]);
      }

      const astroCode = importingInAstro(path);
      expect(await violations("src/pages/a.astro", astroCode)).toEqual([
        "no-restricted-imports",
      ]);
    },
  );

  it("rejects z from astro:content but accepts the rest", async () => {
    const rejected = `import { z } from "astro:content";\nz.string();\n`;
    const accepted = `import { getCollection } from "astro:content";\nawait getCollection("countries");\n`;

    expect(await violations("src/content/a.ts", rejected)).toEqual([
      "no-restricted-imports",
    ]);
    expect(await violations("src/content/a.ts", accepted)).toEqual([]);
  });
});
