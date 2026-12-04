import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The panel calls the API through VITE_API_BASE_URL (see .env.example); no dev proxy.
export default defineConfig({
  plugins: [react()],
  server: { port: 3000 },
  test: { environment: "node", include: ["src/**/*.test.{js,jsx}"] },
});
