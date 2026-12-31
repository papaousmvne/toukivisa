// @ts-check
import { fileURLToPath, URL } from "node:url";
import js from "@eslint/js";
import astro from "eslint-plugin-astro";
import { defineConfig, includeIgnoreFile } from "eslint/config";
import tseslint from "typescript-eslint";

// Dependency direction, see docs/ARCHITECTURE.md, section 5:
//   pages → components, islands → content → domain
//   worker ─────────────────────────────→ domain

const ZOD_MESSAGE = 'Import Zod from "zod", never from Astro.';

const forbiddenEverywhere = {
  paths: [
    { name: "astro/zod", message: ZOD_MESSAGE },
    { name: "astro:schema", message: ZOD_MESSAGE },
    { name: "astro:content", importNames: ["z"], message: ZOD_MESSAGE },
    { name: "@preact/signals", message: "Use plain hooks, not signals." },
  ],
};

/**
 * ESLint replaces rule options instead of merging them, so each layer
 * must repeat the imports that are forbidden everywhere.
 *
 * @param {string} layer
 * @param {string[]} forbiddenLayers
 * @param {{ regex: string, message: string }[]} [extraPatterns]
 */
function restrict(layer, forbiddenLayers, extraPatterns = []) {
  /** @type {import("eslint").Linter.RulesRecord} */
  const rules = {
    "no-restricted-imports": [
      "error",
      {
        ...forbiddenEverywhere,
        patterns: [
          {
            regex: `(^|/)(${forbiddenLayers.join("|")})(/|$)`,
            message: `"${layer}" cannot depend on this layer.`,
          },
          ...extraPatterns,
        ],
      },
    ],
  };
  return { files: [`src/${layer}/**`], rules };
}

const OUTSIDE_DOMAIN = ["pages", "components", "islands", "content", "worker"];
const PACKAGE_MESSAGE = '"domain" cannot import any external package.';

export default defineConfig(
  includeIgnoreFile(fileURLToPath(new URL(".gitignore", import.meta.url))),
  js.configs.recommended,
  tseslint.configs.strict,
  astro.configs.recommended,

  { rules: { "no-restricted-imports": ["error", forbiddenEverywhere] } },
  restrict("pages", ["worker"]),
  restrict("components", ["pages", "worker"]),
  restrict("islands", ["pages", "worker"]),
  restrict("content", ["pages", "components", "islands", "worker"]),
  restrict("worker", ["pages", "components", "islands", "content"]),
  restrict("domain", OUTSIDE_DOMAIN, [
    { regex: "^[^.]", message: PACKAGE_MESSAGE },
  ]),
  {
    ...restrict("domain", OUTSIDE_DOMAIN, [
      { regex: "^(?!vitest$)[^.]", message: PACKAGE_MESSAGE },
    ]),
    files: ["src/domain/**/*.test.ts"],
  },
  {
    files: ["src/domain/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "ImportExpression",
          message: '"domain" cannot use dynamic imports.',
        },
      ],
    },
  },
);
