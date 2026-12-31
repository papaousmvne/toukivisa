// @ts-check
import js from "@eslint/js";
import astro from "eslint-plugin-astro";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

// Sens des dépendances, voir docs/ARCHITECTURE.md, section 5 :
//   pages → composants, iles → contenu → domaine
//   worker ─────────────────────────────→ domaine

const MESSAGE_ZOD = "Importer Zod depuis « zod », jamais depuis Astro.";

const interditsPartout = {
  paths: [
    { name: "astro/zod", message: MESSAGE_ZOD },
    { name: "astro:schema", message: MESSAGE_ZOD },
    { name: "astro:content", importNames: ["z"], message: MESSAGE_ZOD },
    {
      name: "@preact/signals",
      message: "Utiliser les hooks classiques, pas les signals.",
    },
  ],
};

/**
 * ESLint remplace les options d'une règle au lieu de les fusionner :
 * chaque dossier reprend donc aussi les interdits communs.
 *
 * @param {string} dossier
 * @param {string[]} couches
 * @param {{ regex: string, message: string }[]} [autres]
 */
function interdire(dossier, couches, autres = []) {
  /** @type {import("eslint").Linter.RulesRecord} */
  const rules = {
    "no-restricted-imports": [
      "error",
      {
        ...interditsPartout,
        patterns: [
          {
            regex: `(^|/)(${couches.join("|")})(/|$)`,
            message: `« ${dossier} » ne peut pas dépendre de cette couche.`,
          },
          ...autres,
        ],
      },
    ],
  };
  return { files: [`src/${dossier}/**`], rules };
}

const HORS_DOMAINE = ["pages", "composants", "iles", "contenu", "worker"];
const MESSAGE_PAQUET = "« domaine » n'importe aucun paquet externe.";

export default defineConfig(
  globalIgnores(["dist/", ".astro/"]),
  js.configs.recommended,
  tseslint.configs.strict,
  astro.configs.recommended,

  { rules: { "no-restricted-imports": ["error", interditsPartout] } },
  interdire("pages", ["worker"]),
  interdire("composants", ["pages", "worker"]),
  interdire("iles", ["pages", "worker"]),
  interdire("contenu", ["pages", "composants", "iles", "worker"]),
  interdire("worker", ["pages", "composants", "iles", "contenu"]),
  interdire("domaine", HORS_DOMAINE, [
    { regex: "^[^.]", message: MESSAGE_PAQUET },
  ]),
  {
    ...interdire("domaine", HORS_DOMAINE, [
      { regex: "^(?!vitest$)[^.]", message: MESSAGE_PAQUET },
    ]),
    files: ["src/domaine/**/*.test.ts"],
  },
  {
    files: ["src/domaine/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "ImportExpression",
          message: "Pas d'import dynamique dans « domaine ».",
        },
      ],
    },
  },
);
