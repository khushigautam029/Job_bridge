import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
    resolve: {
        dedupe: ["react", "react-dom"],
    },
    plugins: [
        react(),
        tailwindcss(),
    ],
});
