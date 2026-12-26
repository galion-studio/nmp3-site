import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * Static GitHub Pages build of the NMP3 React app (client-only SPA).
 *
 * No tanstackStart() / nitro(): there is no SSR server on GitHub Pages.
 * The route tree comes from the committed src/routeTree.gen.ts.
 *
 * "./routes/__root" (imported by src/routeTree.gen.ts) is aliased to
 * src/pages-root.tsx so the SPA does not render <html>/<head>/<body> inside
 * #root. src/routes/__root.tsx itself stays untouched for the SSR build.
 */
const pagesRoot = fileURLToPath(new URL("./src/pages-root.tsx", import.meta.url));

export default defineConfig({
  base: "/nmp3-site/",
  publicDir: "public",
  resolve: {
    tsconfigPaths: true,
    alias: [{ find: /^\.\/routes\/__root$/, replacement: pagesRoot }],
  },
  plugins: [tailwindcss(), viteReact()],
  build: {
    outDir: "dist-pages",
    emptyOutDir: true,
    sourcemap: false,
  },
});
