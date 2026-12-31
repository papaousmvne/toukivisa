import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const eslint = new ESLint();

const REGLES_IMPORT = ["no-restricted-imports", "no-restricted-syntax"];

/** Analyse un fichier fictif et renvoie les règles d'import qu'il enfreint. */
async function infractions(fichier: string, code: string): Promise<string[]> {
  const [resultat] = await eslint.lintText(code, { filePath: fichier });
  if (!resultat) throw new Error(`${fichier} n'a pas été analysé`);

  const erreurFatale = resultat.messages.find((message) => message.fatal);
  if (erreurFatale) throw new Error(erreurFatale.message);

  return resultat.messages
    .map((message) => message.ruleId ?? "fichier ignoré")
    .filter(
      (regle) => REGLES_IMPORT.includes(regle) || regle === "fichier ignoré",
    );
}

const importer = (chemin: string) => `import { x } from "${chemin}";\nx();\n`;
const importerDansAstro = (chemin: string) => `---\n${importer(chemin)}---\n`;

describe("sens des dépendances", () => {
  it.each([
    ["src/domaine/a.ts", "./b"],
    ["src/domaine/recherche/a.ts", "../niveau"],
    ["src/domaine/a.test.ts", "vitest"],
    ["src/contenu/a.ts", "../domaine/b"],
    ["src/contenu/a.ts", "zod"],
    ["src/iles/A.tsx", "../contenu/b"],
    ["src/iles/A.tsx", "preact/hooks"],
    ["src/worker/a.ts", "../domaine/b"],
    ["src/worker/a.ts", "zod"],
  ])("%s peut importer %s", async (fichier, chemin) => {
    expect(await infractions(fichier, importer(chemin))).toEqual([]);
  });

  it.each([
    ["src/domaine/a.ts", "../contenu/b"],
    ["src/domaine/a.ts", "../contenu"],
    ["src/domaine/recherche/a.ts", "../../iles/B"],
    ["src/domaine/a.ts", "zod"],
    ["src/domaine/a.ts", "preact"],
    ["src/domaine/a.ts", "astro:content"],
    ["src/domaine/a.ts", "node:fs"],
    ["src/domaine/a.ts", "vitest"],
    ["src/domaine/a.test.ts", "../contenu/b"],
    ["src/domaine/a.test.ts", "zod"],
    ["src/contenu/a.ts", "../pages/b"],
    ["src/contenu/a.ts", "../composants/B.astro"],
    ["src/contenu/a.ts", "../iles/B"],
    ["src/contenu/a.ts", "../worker/b"],
    ["src/iles/A.tsx", "../pages/b"],
    ["src/iles/A.tsx", "../worker/b"],
    ["src/worker/a.ts", "../contenu/schema"],
    ["src/worker/a.ts", "../composants/B.astro"],
    ["src/worker/a.ts", "../iles/B"],
    ["src/worker/a.ts", "../pages/b"],
  ])("%s ne peut pas importer %s", async (fichier, chemin) => {
    expect(await infractions(fichier, importer(chemin))).toEqual([
      "no-restricted-imports",
    ]);
  });

  it.each([
    ["src/composants/A.astro", "../contenu/b"],
    ["src/composants/A.astro", "../iles/B"],
    ["src/pages/a.astro", "../composants/B.astro"],
    ["src/pages/pays/a.astro", "../../contenu/b"],
  ])("%s peut importer %s", async (fichier, chemin) => {
    expect(await infractions(fichier, importerDansAstro(chemin))).toEqual([]);
  });

  it.each([
    ["src/composants/A.astro", "../pages/b"],
    ["src/composants/A.astro", "../worker/b"],
    ["src/pages/a.astro", "../worker/b"],
  ])("%s ne peut pas importer %s", async (fichier, chemin) => {
    expect(await infractions(fichier, importerDansAstro(chemin))).toEqual([
      "no-restricted-imports",
    ]);
  });

  it("interdit les imports dynamiques dans domaine", async () => {
    expect(
      await infractions("src/domaine/a.ts", `await import("../contenu/b");\n`),
    ).toEqual(["no-restricted-syntax"]);
  });
});

describe("imports interdits partout", () => {
  it.each(["astro/zod", "astro:schema", "@preact/signals"])(
    "refuse %s",
    async (chemin) => {
      for (const dossier of ["contenu", "iles", "worker"]) {
        expect(
          await infractions(`src/${dossier}/a.ts`, importer(chemin)),
        ).toEqual(["no-restricted-imports"]);
      }
      expect(
        await infractions("src/pages/a.astro", importerDansAstro(chemin)),
      ).toEqual(["no-restricted-imports"]);
    },
  );

  it("refuse z depuis astro:content, mais accepte le reste", async () => {
    const refuse = `import { z } from "astro:content";\nz.string();\n`;
    const accepte = `import { getCollection } from "astro:content";\nawait getCollection("pays");\n`;

    expect(await infractions("src/contenu/a.ts", refuse)).toEqual([
      "no-restricted-imports",
    ]);
    expect(await infractions("src/contenu/a.ts", accepte)).toEqual([]);
  });
});
