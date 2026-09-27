import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    sveltekit({
      compilerOptions: {
        // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
        runes: ({ filename }) =>
          filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
        // `await` in components, used with the remote functions in src/routes/data.remote.ts.
        experimental: { async: true },
      },
      // Self-hosted Node server (`pnpm run build && pnpm start`), see Dockerfile.
      adapter: adapter(),
      // Experimental: /levels and the AIS stream are remote functions (query, query.live).
      experimental: { remoteFunctions: true },
    }),
  ],
  // Listen on all interfaces with a fixed port: in the dev container only
  // forwarded ports (5173 here) are reachable from outside.
  server: { host: true, port: 5173, strictPort: true },
  preview: { host: true, port: 5173, strictPort: true },
  // svelte-maplibre-gl/vite imports the maplibre worker with `?worker&url`,
  // which the dependency optimizer (rolldown) can't load, and a pre-bundled
  // maplibre-gl looks for its worker in the wrong place. Serve both as-is.
  optimizeDeps: { exclude: ['maplibre-gl', 'svelte-maplibre-gl/vite'] },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
