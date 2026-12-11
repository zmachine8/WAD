import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig(({ mode }) => {
  const { PORT = "3000" } = loadEnv(mode, process.cwd(), "");
  const proxy = { "/api": `http://127.0.0.1:${PORT}` };
  return {
    plugins: [vue()],
    server: { proxy },
    preview: { proxy },
  };
});
