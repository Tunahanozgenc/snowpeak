export interface IconDefinition {
  viewBox: string;
  paths: readonly string[];
  fill?: boolean;
}

export const ICON_PATHS = {
  'arrow-right': {
    viewBox: '0 0 24 24',
    paths: ['M5 12h14', 'm13 6 6 6-6 6'],
  },
  'arrow-left': {
    viewBox: '0 0 24 24',
    paths: ['M19 12H5', 'm11 18-6-6 6-6'],
  },
  'chevron-right': {
    viewBox: '0 0 24 24',
    paths: ['m9 18 6-6-6-6'],
  },
  'chevron-down': {
    viewBox: '0 0 24 24',
    paths: ['m6 9 6 6 6-6'],
  },
  check: {
    viewBox: '0 0 24 24',
    paths: ['M20 6 9 17l-5-5'],
  },
  close: {
    viewBox: '0 0 24 24',
    paths: ['M18 6 6 18', 'm6 6 12 12'],
  },
  menu: {
    viewBox: '0 0 24 24',
    paths: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  },
  mountain: {
    viewBox: '0 0 24 24',
    paths: ['m8 3 4 8 5-5 5 15H2L8 3z'],
  },
  snowflake: {
    viewBox: '0 0 24 24',
    paths: [
      'M12 2v20',
      'M2 12h20',
      'm4.93 4.93 14.14 14.14',
      'm19.07 4.93-14.14 14.14',
      'm10 4 2 2 2-2',
      'm10 20 2-2 2 2',
      'm4 10 2 2-2 2',
      'm20 10-2 2 2 2',
    ],
  },
  wind: {
    viewBox: '0 0 24 24',
    paths: [
      'M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2',
      'M9.6 4.6A2 2 0 1 1 11 8H2',
      'M12.6 19.4A2 2 0 1 0 14 16H2',
    ],
  },
  sun: {
    viewBox: '0 0 24 24',
    paths: [
      'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
      'M12 2v2',
      'M12 20v2',
      'm4.93 4.93 1.41 1.41',
      'm17.66 17.66 1.41 1.41',
      'M2 12h2',
      'M20 12h2',
      'm6.34 17.66-1.41 1.41',
      'm19.07 4.93-1.41 1.41',
    ],
  },
  cloud: {
    viewBox: '0 0 24 24',
    paths: ['M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z'],
  },
  ski: {
    viewBox: '0 0 24 24',
    paths: [
      'M6 3v14a4 4 0 0 1-2 3.46',
      'M12 3v14a4 4 0 0 1-2 3.46',
      'M17 4v16',
      'M20 4v16',
      'M4 11h10',
    ],
  },
  snowboard: {
    viewBox: '0 0 24 24',
    paths: [
      'M7 4a3 3 0 0 1 6 0v16a3 3 0 0 1-6 0V4Z',
      'M16 4l4 16',
      'M8.5 8.5h3',
      'M8.5 15.5h3',
    ],
  },
  helmet: {
    viewBox: '0 0 24 24',
    paths: [
      'M4 13a8 8 0 0 1 16 0v2a3 3 0 0 1-3 3h-2l-3-3H4v-2Z',
      'M8 18v2a1 1 0 0 0 1 1h4',
    ],
  },
  shield: {
    viewBox: '0 0 24 24',
    paths: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z'],
  },
  tag: {
    viewBox: '0 0 24 24',
    paths: [
      'M12 2H2v10l9.29 9.29a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4L12 2Z',
      'M7 7h.01',
    ],
  },
  ticket: {
    viewBox: '0 0 24 24',
    paths: [
      'M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z',
      'M13 5v2',
      'M13 17v2',
      'M13 11v2',
    ],
  },
  calendar: {
    viewBox: '0 0 24 24',
    paths: [
      'M8 2v4',
      'M16 2v4',
      'M3 10h18',
      'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
    ],
  },
  'map-pin': {
    viewBox: '0 0 24 24',
    paths: [
      'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z',
      'M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
    ],
  },
  phone: {
    viewBox: '0 0 24 24',
    paths: [
      'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92Z',
    ],
  },
  message: {
    viewBox: '0 0 24 24',
    paths: [
      'M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z',
    ],
  },
  globe: {
    viewBox: '0 0 24 24',
    paths: [
      'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z',
      'M2 12h20',
      'M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z',
    ],
  },
  user: {
    viewBox: '0 0 24 24',
    paths: [
      'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2',
      'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
    ],
  },
  lock: {
    viewBox: '0 0 24 24',
    paths: [
      'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z',
      'M7 11V7a5 5 0 0 1 10 0v4',
    ],
  },
  logout: {
    viewBox: '0 0 24 24',
    paths: [
      'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4',
      'm16 17 5-5-5-5',
      'M21 12H9',
    ],
  },
  plus: {
    viewBox: '0 0 24 24',
    paths: ['M12 5v14', 'M5 12h14'],
  },
  minus: {
    viewBox: '0 0 24 24',
    paths: ['M5 12h14'],
  },
  trash: {
    viewBox: '0 0 24 24',
    paths: [
      'M3 6h18',
      'M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6',
      'M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2',
    ],
  },
  edit: {
    viewBox: '0 0 24 24',
    paths: [
      'M12 20h9',
      'M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z',
    ],
  },
  bell: {
    viewBox: '0 0 24 24',
    paths: [
      'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9',
      'M10.3 21a1.94 1.94 0 0 0 3.4 0',
    ],
  },
  package: {
    viewBox: '0 0 24 24',
    paths: [
      'm7.5 4.27 9 5.15',
      'M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z',
      'm3.3 7 8.7 5 8.7-5',
      'M12 22V12',
    ],
  },
  list: {
    viewBox: '0 0 24 24',
    paths: [
      'M8 6h13',
      'M8 12h13',
      'M8 18h13',
      'M3 6h.01',
      'M3 12h.01',
      'M3 18h.01',
    ],
  },
  megaphone: {
    viewBox: '0 0 24 24',
    paths: [
      'm3 11 18-5v12L3 14v-3z',
      'M11.6 16.8a3 3 0 1 1-5.8-1.6',
    ],
  },
  refresh: {
    viewBox: '0 0 24 24',
    paths: [
      'M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8',
      'M3 3v5h5',
      'M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16',
      'M16 16h5v5',
    ],
  },
  'external-link': {
    viewBox: '0 0 24 24',
    paths: [
      'M15 3h6v6',
      'M10 14 21 3',
      'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6',
    ],
  },
  alert: {
    viewBox: '0 0 24 24',
    paths: [
      'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z',
      'M12 9v4',
      'M12 17h.01',
    ],
  },
  info: {
    viewBox: '0 0 24 24',
    paths: [
      'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z',
      'M12 16v-4',
      'M12 8h.01',
    ],
  },
  clock: {
    viewBox: '0 0 24 24',
    paths: [
      'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z',
      'M12 6v6l4 2',
    ],
  },
  copy: {
    viewBox: '0 0 24 24',
    paths: [
      'M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2',
      'M16 4h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2',
    ],
  },
  ruler: {
    viewBox: '0 0 24 24',
    paths: [
      'M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z',
      'm14.5 12.5 2-2',
      'm11.5 9.5 2-2',
      'm8.5 6.5 2-2',
      'm17.5 15.5 2-2',
    ],
  },
} as const satisfies Record<string, IconDefinition>;

export type IconName = keyof typeof ICON_PATHS;

export const DIRECTIONAL_ICONS: ReadonlySet<IconName> = new Set<IconName>([
  'arrow-right',
  'arrow-left',
  'chevron-right',
  'logout',
  'external-link',
]);
