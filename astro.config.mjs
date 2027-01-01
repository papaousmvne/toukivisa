// @ts-check
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

// https://astro.build/config
export default defineConfig({
  // Only for what needs a whole address, such as the preview of a shared link.
  // To replace with the real one before the launch.
  site: "https://toukivisa.example",
  // Writes pays/maroc.html, which Cloudflare serves at /pays/maroc.
  build: { format: "file" },
  trailingSlash: "never",
  vite: {
    // The security policy of public/_headers blocks any inline style or script.
    build: { assetsInlineLimit: 0 },
    plugins: [tailwindcss()],
  },
});
