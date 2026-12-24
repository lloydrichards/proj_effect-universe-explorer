import { String } from "effect";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";

export default defineConfig({
  base: "./",
  plugins: [react()],
  server: {
    port: 3000,
    strictPort: true,
    host: "127.0.0.1",
    proxy: {
      "/otlp/": {
        target: "http://127.0.0.1:4318",
        rewrite: (path) => String.replace(path, /^\/otlp/, ""),
      },
    },
  },
  test: {
    include: ["test/**/*.test.ts"],
  },
});
