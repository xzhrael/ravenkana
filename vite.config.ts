import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  publicDir: false,
  build: { emptyOutDir: false, assetsDir: "assets" }
});
