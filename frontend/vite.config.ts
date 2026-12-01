import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Mặc định proxy /api sang backend Docker (8080). Chạy backend bằng Visual Studio (F5)
// thì đặt VITE_PROXY_TARGET=http://localhost:5148 trước khi chạy `npm run dev`.
const target = process.env.VITE_PROXY_TARGET ?? "http://localhost:8080";

export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": target } },
});
