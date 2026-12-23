import type { CommunityEvent, EventPhoto, Prices, Schedule, Status } from './types.ts';

export const MAX_PHOTOS = 3;
const MAX_PHOTO_BYTES = 1_500_000;

/** A message that is safe to show to the person filling in the form. */
export class FormError extends Error {}

function text(form: FormData, name: string, label: string, max: number, required = false): string {
  const value = String(form.get(name) ?? '').replace(/\r\n/g, '\n').trim();
  if (required && !value) throw new FormError(`Please fill in: ${label}.`);
  if (value.length > max) throw new FormError(`${label} is too long. Please keep it under ${max} characters.`);
  return value;
}

export function parseStatus(form: FormData, now = new Date()): Status {
  const state = form.get('state');
  if (state !== 'open' && state !== 'closed') throw new FormError('Please choose Open or Closed.');
  return { state, note: text(form, 'note', 'Note', 200), updatedAt: now.toISOString() };
}

export function parseSchedule(form: FormData): Schedule {
  return {
    weekdayLights: text(form, 'weekdayLights', 'Weekday lights', 100, true),
    weekendLights: text(form, 'weekendLights', 'Friday and Saturday lights', 100, true),
    daytime: text(form, 'daytime', 'Daytime skating', 300, true),
    canteenHours: text(form, 'canteenHours', 'Canteen hours', 200, true),
    washrooms: text(form, 'washrooms', 'Washrooms', 300, true),
    rules: text(form, 'rules', 'Rink rules', 3000),
  };
}

function price(form: FormData, name: string, label: string): number {
  const value = text(form, name, label, 10, true).replace(/^\$/, '');
  if (!/^\d+(\.\d{1,2})?$/.test(value)) throw new FormError(`${label} should be a number, such as 40.`);
  return Number(value);
}

export function parsePrices(form: FormData): Prices {
  return {
    hourly: price(form, 'hourly', 'Community Centre Rental'),
    daily: price(form, 'daily', 'Rink and Building Rental'),
  };
}

export function parseEvent(form: FormData): Omit<CommunityEvent, 'id' | 'photos'> {
  const date = text(form, 'date', 'Date', 10, true);
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new FormError('Please choose a valid date.');
  }
  const startTime = text(form, 'startTime', 'Start time', 5);
  if (startTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) throw new FormError('Please choose a valid start time.');
  return {
    title: text(form, 'title', 'Event name', 120, true),
    date,
    startTime,
    location: text(form, 'location', 'Location', 200),
    description: text(form, 'description', 'Details', 5000, true),
  };
}

export type PhotoSlot = { keep: EventPhoto } | { upload: { data: ArrayBuffer; type: string; alt: string } };

/** Works out the image type from the file's own bytes, not the name the browser sent. */
export function imageType(data: ArrayBuffer): string | null {
  const bytes = new Uint8Array(data);
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes[0] === 0x89 && ascii(1, 4) === 'PNG') return 'image/png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export async function parsePhotos(form: FormData, existing: EventPhoto[]): Promise<PhotoSlot[]> {
  const slots: PhotoSlot[] = [];
  for (let i = 0; i < MAX_PHOTOS; i++) {
    const file = form.get(`photo${i}`);
    const alt = text(form, `alt${i}`, `Photo ${i + 1} description`, 200);
    const current = existing.find((photo) => photo.src === form.get(`current${i}`));

    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_PHOTO_BYTES) throw new FormError(`Photo ${i + 1} is too large. Please choose a smaller one.`);
      const data = await file.arrayBuffer();
      const type = imageType(data);
      if (!type) throw new FormError(`Photo ${i + 1} needs to be a JPG, PNG or WebP picture.`);
      if (!alt) throw new FormError(`Please describe photo ${i + 1} for people who cannot see it.`);
      slots.push({ upload: { data, type, alt } });
    } else if (current && !form.get(`remove${i}`)) {
      if (!alt) throw new FormError(`Please describe photo ${i + 1} for people who cannot see it.`);
      slots.push({ keep: { src: current.src, alt } });
    }
  }
  if (slots.length === 0) throw new FormError('Please add at least one photo.');
  return slots;
}
