import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { copyFileSync, mkdirSync } from "fs";
import { join } from "path";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "copy-public-files",
      writeBundle: () => {
        const publicFiles = ["manifest.json", "background.js", "content.js"];
        publicFiles.forEach((file) => {
          copyFileSync(
            join(process.cwd(), "public", file),
            join(process.cwd(), "dist", file)
          );
        });
        console.log("✅ Copied public files to dist/");
      },
    },
  ],
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});