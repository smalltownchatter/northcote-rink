import { randomUUID } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import defaults from '../data/defaults.json';
import type { Content } from './types.ts';

const contentStore = () => getStore({ name: 'content', consistency: 'strong' });
const photoStore = () => getStore({ name: 'event-photos', consistency: 'strong' });

const fallback = defaults as Content;

/** Reads a section, or its starting value if nobody has edited it. Throws if storage is down. */
export async function load<K extends keyof Content>(key: K): Promise<Content[K]> {
  const saved = await contentStore().get(key, { type: 'json' });
  return (saved as Content[K] | null) ?? fallback[key];
}

/** For public pages: a storage problem shows the starting value instead of an error page. */
export async function loadPublic<K extends keyof Content>(key: K): Promise<Content[K]> {
  try {
    return await load(key);
  } catch (error) {
    console.error(`Could not read "${key}" from storage`, error);
    return fallback[key];
  }
}

export async function save<K extends keyof Content>(key: K, value: Content[K]): Promise<void> {
  await contentStore().setJSON(key, value);
}

/** Changes the events list without losing an edit someone else saves at the same moment. */
export async function updateEvents(
  change: (events: Content['events']) => Content['events'],
): Promise<void> {
  const store = contentStore();
  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await store.getWithMetadata('events', { type: 'json' });
    const next = change((current?.data as Content['events'] | undefined) ?? fallback.events);
    const condition = current?.etag ? { onlyIfMatch: current.etag } : { onlyIfNew: true as const };
    const { modified } = await store.setJSON('events', next, condition);
    if (modified) return;
  }
  throw new Error('The events list was busy. Please try again.');
}

const PHOTO_PATH = '/media/';

export async function savePhoto(data: ArrayBuffer, type: string): Promise<string> {
  const key = randomUUID();
  await photoStore().set(key, data, { metadata: { type } });
  return PHOTO_PATH + key;
}

export async function readPhoto(key: string) {
  return photoStore().getWithMetadata(key, { type: 'arrayBuffer' });
}

/** Removes an uploaded photo. Photos that ship with the site are left alone. */
export async function deletePhoto(src: string): Promise<void> {
  if (src.startsWith(PHOTO_PATH)) await photoStore().delete(src.slice(PHOTO_PATH.length));
}
