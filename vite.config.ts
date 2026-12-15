import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { createApiApp } from './server/app.ts';

function embeddedApiPlugin(): Plugin {
  return {
    name: 'wallet-club-embedded-api',
    configureServer(server) {
      const apiApp = createApiApp();
      server.middlewares.use((req, res, next) => {
        if (req.url?.startsWith('/api/')) {
          return apiApp(req as never, res as never, next);
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), embeddedApiPlugin()],
  server: {
    port: 5173,
  },
});
