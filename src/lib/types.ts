export interface Status {
  state: 'open' | 'closed' | null;
  note: string;
  updatedAt: string | null;
}

export interface Schedule {
  weekdayLights: string;
  weekendLights: string;
  daytime: string;
  canteenHours: string;
  washrooms: string;
  /** One rule per line. The rules section is hidden while this is empty. */
  rules: string;
}

export interface Prices {
  hourly: number;
  daily: number;
}

export interface EventPhoto {
  src: string;
  alt: string;
}

export interface CommunityEvent {
  id: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM, or empty when no time is set. */
  startTime: string;
  location: string;
  description: string;
  photos: EventPhoto[];
}

export interface Content {
  status: Status;
  schedule: Schedule;
  prices: Prices;
  events: CommunityEvent[];
}
