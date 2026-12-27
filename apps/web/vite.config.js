import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, "");
  const apiProxyTarget = env.VITE_API_PROXY_TARGET || "http://localhost:4000";

  return {
    plugins: [react()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    css: {
      preprocessorOptions: {
        scss: {
          api: "modern-compiler",
        },
      },
    },
    optimizeDeps: {
      include: ["@lichphongthuy/shared-engines", "lunar-javascript"],
    },
    server: {
      port: 5173,
      strictPort: false,
      proxy: {
        "/api": {
          target: apiProxyTarget,
          changeOrigin: true,
        },
        // Ảnh đã upload (avatar, mặt bằng) do Backend phục vụ tĩnh
        "/uploads": {
          target: apiProxyTarget,
          changeOrigin: true,
        },
      },
    },
    preview: {
      port: 4173,
    },
    build: {
      outDir: "dist",
      sourcemap: false,
      commonjsOptions: {
        include: [/shared-engines/, /node_modules/],
      },
      rollupOptions: {
        output: {
          manualChunks(id) {
            const norm = id.replace(/\\/g, "/");
            if (norm.includes("lunar-javascript")) {
              return "vendor-lunar";
            }
            if (norm.includes("shared-engines/engines")) {
              return "shared-engines";
            }
            if (
              norm.includes("node_modules/@reduxjs/") ||
              norm.includes("node_modules/redux/") ||
              norm.includes("node_modules/react-redux/") ||
              norm.includes("node_modules/redux-persist/") ||
              norm.includes("node_modules/immer/") ||
              norm.includes("node_modules/reselect/")
            ) {
              return "vendor-redux";
            }
            if (
              norm.includes("node_modules/react-hook-form/") ||
              norm.includes("node_modules/@hookform/") ||
              norm.includes("node_modules/yup/")
            ) {
              return "vendor-forms";
            }
            if (
              norm.includes("node_modules/react/") ||
              norm.includes("node_modules/react-dom/") ||
              norm.includes("node_modules/react-router")
            ) {
              return "vendor-react";
            }
            return undefined;
          },
        },
      },
    },
  };
});
