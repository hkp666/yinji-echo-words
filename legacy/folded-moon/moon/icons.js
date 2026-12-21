const ICONS = {
  arrowRight: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  arrowLeft: '<path d="M20 12H5M11 6l-6 6 6 6"/>',
  soundOn: '<path d="M4 9.5v5h3.4l4.6 3.6V5.9L7.4 9.5Z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.7 7.7 0 0 1 0 11"/>',
  soundOff: '<path d="M4 9.5v5h3.4l4.6 3.6V5.9L7.4 9.5Z"/><path d="m16 9 5 5M21 9l-5 5"/>',
  chapters: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  rotate: '<path d="M20 12a8 8 0 1 1-2.35-5.65"/><path d="M20 4v5h-5"/>',
  shard: '<path d="m12 2.6 6.2 9.4-6.2 9.4L5.8 12Z" fill="currentColor" stroke="none"/><path d="m12 5.6-2.9 6.4 2.9 6.4 2.9-6.4Z" fill="rgba(255,255,255,.4)" stroke="none"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7"/>',
  check: '<path d="m5 12.5 4.2 4.2L19 6.8"/>',
  sparkle: '<path d="M12 3c.7 4.3 2.4 6 6.7 6.7-4.3.7-6 2.4-6.7 6.7-.7-4.3-2.4-6-6.7-6.7C9.6 9 11.3 7.3 12 3Z"/><path d="M18.5 16.5c.3 1.6 1 2.3 2.5 2.5-1.6.3-2.3 1-2.5 2.5-.3-1.6-1-2.3-2.5-2.5 1.6-.3 2.3-1 2.5-2.5Z"/>',
  home: '<path d="M4 11.2 12 4l8 7.2"/><path d="M6.5 9.8V20h11V9.8"/><path d="M10 20v-5h4v5"/>',
};

export function icon(name, className = '') {
  return `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] ?? ''}</svg>`;
}

export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((slot) => {
    if (slot.dataset.iconReady === 'true') return;
    slot.innerHTML = icon(slot.dataset.icon);
    slot.dataset.iconReady = 'true';
  });
}
