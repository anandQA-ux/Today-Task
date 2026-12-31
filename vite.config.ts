import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Everything (JS, CSS, icon) is inlined into one index.html so the app
// opens straight from disk: no server and no network needed.
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
});
