import type { APIRoute } from 'astro';
import { readPhoto } from '../../lib/content.ts';

export const GET: APIRoute = async ({ params }) => {
  const photo = /^[0-9a-f-]{36}$/.test(params.key ?? '') ? await readPhoto(params.key!) : null;
  if (!photo) return new Response('Not found', { status: 404 });
  return new Response(photo.data, {
    headers: {
      'Content-Type': String(photo.metadata.type),
      'X-Content-Type-Options': 'nosniff',
      // Each upload gets a new address, so a photo never changes once saved.
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
