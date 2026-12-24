import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // FastAPI serves the built site from the "static" folder
  build: {
    outDir: "../static",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        // Fixed names, so a rebuild replaces the old files in git
        entryFileNames: "assets/[name].js",
        assetFileNames: (file) =>
          file.names[0]?.endsWith(".css") ? "assets/[name][extname]" : "assets/[name]-[hash][extname]",
      },
    },
  },
  server: { proxy: { "/api": "http://127.0.0.1:8000" } },
});
