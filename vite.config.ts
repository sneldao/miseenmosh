import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";


/** Generated character LOD experiments live in public/ for the art pipeline,
 *  but the runtime now uses shared index streams instead of those duplicate
 *  GLBs. Keep them out of the deployable artifact without deleting the
 *  regenerable source copies from the author's workspace. */
function pruneUnusedCharacterLods(): Plugin {
  return {
    name: "prune-unused-character-lods",
    apply: "build",
    closeBundle() {
      rmSync(resolve(process.cwd(), "dist/models-opt"), { recursive: true, force: true });
    },
  };
}

export default defineConfig({
  plugins: [react(), pruneUnusedCharacterLods()],
  base: "./",
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        // the vendor splits land as parallel requests and cache across game
        // updates: judges refresh into a warm cache, and a gameplay patch no
        // longer re-downloads three.js
        manualChunks: {
          // three.js is the payload — one cacheable chunk, requested in
          // parallel with the game code, unchanged across gameplay patches
          three: ["three", "@react-three/fiber", "@react-three/drei", "react", "react-dom", "zustand"],
        },
      },
    },
  },
});
