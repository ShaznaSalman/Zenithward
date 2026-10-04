/**
 * Hand-drawn, thin-line astronomy icon set (24×24 grid, stroke = currentColor).
 * Use in templates via <Icon name="telescope" />, or in client scripts via iconSvg('telescope').
 * Data files (tools.json, learning-paths.json, roadmap.json) refer to these by name.
 */
export const icons = {
  telescope:
    '<path d="M3.5 13.5l11-5.5 2 4-11 5.5z"/><path d="M14.5 8l3.5-1.8 2 4-3.5 1.8"/><path d="M10 15.5L7 21.5M11 15l3.5 6.5M10.5 15.2V21.5"/>',
  planet:
    '<circle cx="12" cy="12" r="5.2"/><path d="M7.6 14.6C4.2 16.9 2.6 18.9 3.5 19.6c1.4 1.1 7-1.5 11.6-5.2s7.6-8.1 6.2-9c-.8-.6-2.6 0-4.9 1.4"/>',
  camera:
    '<path d="M3.5 8.5A1.5 1.5 0 0 1 5 7h2.5l1.5-2.5h6L16.5 7H19a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z"/><circle cx="12" cy="12.8" r="3.6"/>',
  processing:
    '<rect x="3" y="4" width="18" height="12.5" rx="1.5"/><path d="M8.5 20.5h7M12 16.5v4"/><path d="M5.5 14l2.5-3.5 2.3 2 2.2-4 2.3 3 1.7-1.5 2 4"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.6 8.4l-2.2 5-5 2.2 2.2-5z"/><path d="M12 3v1.6M12 19.4V21M3 12h1.6M19.4 12H21"/>',
  moon: '<path d="M19.5 14.6A8 8 0 1 1 9.4 4.5a6.3 6.3 0 0 0 10.1 10.1z"/>',
  galaxy:
    '<path d="M12.2 12.1c1.2-.9.7-2.7-.9-2.8-2.2-.2-4 2-3.3 4.3.8 2.6 4.1 3.6 6.6 2.4 3.1-1.5 4-5.6 2.3-8.4C15 4.6 9.9 3.8 6.6 6.3 3.5 8.7 3 13.4 5 16.6"/><path d="M19 7.4c1.6 2.6 1.8 6.1-.2 9"/>',
  sparkle: '<path d="M12 3.5l1.7 5.8 5.8 1.7-5.8 1.7L12 18.5l-1.7-5.8L4.5 11l5.8-1.7z"/><path d="M18.5 3.5v3M17 5h3"/>',
  spectrum: '<path d="M10 5l6.5 12.5h-13z"/><path d="M1.5 12.5l6-1.5M13.2 11l8.3-2.5M13.8 12.3l7.7.2M14.4 13.6l7.1 3"/>',
  flask: '<path d="M9 3.5h6M10 3.5v6l-5.3 9A1.6 1.6 0 0 0 6.1 21h11.8a1.6 1.6 0 0 0 1.4-2.5l-5.3-9v-6"/><path d="M7 15.5h10"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M9.5 2.5h5M12 2.5V6M18.5 6.5l1.3-1.3"/>',
  frame: '<path d="M4 8.5V4h4.5M15.5 4H20v4.5M20 15.5V20h-4.5M8.5 20H4v-4.5"/><circle cx="12" cy="12" r="3.2"/>',
  skyglow:
    '<path d="M2.5 20.5h19"/><path d="M4.5 20.5v-6h3v6M8.5 20.5v-9h3.5v9M13 20.5v-5h3v5M17 20.5v-7.5h2.5v7.5"/><path d="M15 4.5l.6 1.9 1.9.6-1.9.6-.6 1.9-.6-1.9-1.9-.6 1.9-.6z"/>',
  target: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22"/>',
  pin: '<path d="M12 21s-6.5-5.9-6.5-11a6.5 6.5 0 0 1 13 0c0 5.1-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.3 2"/>',
  mount: '<rect x="8.5" y="3" width="7" height="4.5" rx="1"/><path d="M12 7.5v3M12 10.5L6 21M12 10.5L18 21M12 10.5V21"/>',
  binoculars:
    '<circle cx="6.5" cy="15.5" r="3.5"/><circle cx="17.5" cy="15.5" r="3.5"/><path d="M3.3 14l1.9-7.5h3.3l.9 5.5M20.7 14l-1.9-7.5h-3.3l-.9 5.5M9.4 11.5h5.2"/>',
  bulb: '<path d="M9.5 17.5h5M10.5 20.5h3M12 3.5a5.8 5.8 0 0 0-3.4 10.5c.6.5.9 1.2.9 2v1.5h5V16c0-.8.3-1.5.9-2A5.8 5.8 0 0 0 12 3.5z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  night: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  satellite:
    '<rect x="9.5" y="9.5" width="5" height="5" rx="1" transform="rotate(45 12 12)"/><path d="M8.6 8.6L4.4 4.4M15.4 15.4l4.2 4.2M3 8l5-5M16 21l5-5"/><path d="M17 3.5a4 4 0 0 1 3.5 3.5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  arrow: '<path d="M4 12h15M14 6.5l5.5 5.5-5.5 5.5"/>',
  // one per naked-eye planet, plus meteors (used by the sky bar and the calendar)
  mercury: '<circle cx="12" cy="12" r="5.5"/><path d="M10 10.2h.01M13.6 13.2h.01M11.2 14.6h.01"/>',
  venus: '<circle cx="12" cy="12" r="7.5"/><path d="M5.8 10c3.4-1.7 8.6-1.7 12.4 0M5.5 13.6c3.8 1.6 9.2 1.6 13 0"/>',
  mars: '<circle cx="12" cy="12" r="6.8"/><path d="M8.3 7.2a6.8 6.8 0 0 1 7.4 0"/><path d="M9 13.4c1.7-.9 3.3-.1 5 1.2"/>',
  jupiter: '<circle cx="12" cy="12" r="8.2"/><path d="M4.4 9.4h15.2M3.9 12.4h16.2M4.8 15.4h14.4"/><ellipse cx="15.2" cy="13.9" rx="1.7" ry="1" fill="currentColor" stroke="none"/>',
  saturn:
    '<circle cx="12" cy="12" r="5.2"/><path d="M7.6 14.6C4.2 16.9 2.6 18.9 3.5 19.6c1.4 1.1 7-1.5 11.6-5.2s7.6-8.1 6.2-9c-.8-.6-2.6 0-4.9 1.4"/>',
  meteor: '<circle cx="17" cy="7" r="2.6"/><path d="M15.1 8.9L5 19M12.6 7.6L6.5 13.7M16.4 11.4L10.3 17.5"/>',
  bell: '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14z"/><path d="M10.2 20.5a2 2 0 0 0 3.6 0"/>',
  bellOn: '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14z" fill="currentColor" fill-opacity=".25"/><path d="M10.2 20.5a2 2 0 0 0 3.6 0M3.5 8.5a8.5 8.5 0 0 1 2.4-4M20.5 8.5a8.5 8.5 0 0 0-2.4-4"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/><path d="M8 13.5h2M14 13.5h2M8 17h2"/>',
} as const;

export type IconName = keyof typeof icons;

export function iconSvg(name: string, size = 20, cls = 'icon'): string {
  const body = (icons as Record<string, string>)[name] ?? icons.sparkle;
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}
