import type { Handle } from '@sveltejs/kit';

export const handle: Handle = async ({ event, resolve }) => {
  // Liveness check for the Docker HEALTHCHECK.
  if (event.url.pathname === '/healthz') return new Response('ok');

  const response = await resolve(event);
  // Live queries stream Server-Sent Events; stop Nginx (Proxy Manager) from buffering them.
  if (response.headers.get('content-type')?.startsWith('text/event-stream')) {
    response.headers.set('x-accel-buffering', 'no');
  }
  return response;
};
