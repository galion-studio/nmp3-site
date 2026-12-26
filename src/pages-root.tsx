import { createRootRoute, Outlet } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";

/**
 * SPA root for the GitHub Pages build only (aliased from "./routes/__root"
 * in vite.pages.config.ts). The document shell (<html>, <head>, <body>) is
 * provided by index.html, so this renders only the app content.
 */
export const Route = createRootRoute({
  component: () => (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  ),
});
