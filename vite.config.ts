import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  publicDir: false,
  build: { emptyOutDir: false, assetsDir: "assets" },
  plugins: [
    {
      name: "ravenkana-local-assets",
      apply: "serve",
      transformIndexHtml(html) {
        return html.replace('<base href="./">', '<base href="/">');
      },
      configureServer(server) {
        server.middlewares.use((request, _response, next) => {
          if (
            /^\/(api\/v1\/(collections|exercises)\/|audio\/|fonts\/|ravenkana\.svg$)/.test(
              request.url ?? "",
            )
          ) {
            request.url = `/dist${request.url}`;
          }
          next();
        });
      },
    },
  ],
});
