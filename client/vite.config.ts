import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/objectives": "http://localhost:3000",
      "/chat": "http://localhost:3000",
      "/settings": "http://localhost:3000",
      "/help": "http://localhost:3000"
    }
  }
});
