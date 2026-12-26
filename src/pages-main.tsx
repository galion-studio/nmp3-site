import { installPagesBaseShim } from "./pages-base-shim";

installPagesBaseShim();
import "./styles.css";
import { createRoot } from "react-dom/client";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { AppErrorComponent } from "@/lib/error-component";
import { previewPathRewrite } from "@/lib/preview-path-prefix";
import { routeTree } from "./routeTree.gen";

const router = createRouter({
  routeTree,
  rewrite: previewPathRewrite(),
  defaultErrorComponent: AppErrorComponent,
  basepath: import.meta.env.BASE_URL.replace(/\/$/, ""),
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

const container = document.getElementById("root");
if (!container) throw new Error("Missing #root element");

createRoot(container).render(<RouterProvider router={router} />);
