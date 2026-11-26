import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  root: "client",
  plugins: [react()],
  server: {
    port: 3000,
    // Forward API calls to the Express server during development.
    proxy: {
      "/api": "http://localhost:8000",
    },
  },
  build: {
    outDir: "../dist/client",
    emptyOutDir: true,
  },
});
