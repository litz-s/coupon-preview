const PATHS = {
  back: '<path d="M15 4.5 7.5 12l7.5 7.5"/>',
  phone: '<path d="M5.2 3.8h3.3l1.7 4.4-2 1.6a12.4 12.4 0 0 0 6 6l1.6-2 4.4 1.7v3.3a1.9 1.9 0 0 1-2 1.9A15.4 15.4 0 0 1 3.3 5.8a1.9 1.9 0 0 1 1.9-2z"/>',
  video: '<rect x="2.8" y="6" width="12.8" height="12" rx="3.2"/><path d="m15.6 10.6 5.6-3v8.8l-5.6-3"/>',
  camera: '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M9.3 5h5.4l1.4 2h2.2A1.9 1.9 0 0 1 20.2 8.9v8.2a1.9 1.9 0 0 1-1.9 1.9H5.7a1.9 1.9 0 0 1-1.9-1.9V8.9A1.9 1.9 0 0 1 5.7 7h2.2zM12 9.2a3.7 3.7 0 1 0 0 7.4 3.7 3.7 0 0 0 0-7.4z"/><circle fill="currentColor" stroke="none" cx="12" cy="12.9" r="2.1"/>',
  mic: '<rect x="8.8" y="2.8" width="6.4" height="11.4" rx="3.2"/><path d="M5.3 11.3a6.7 6.7 0 0 0 13.4 0M12 18v3.2"/>',
  image: '<rect x="3.2" y="3.2" width="17.6" height="17.6" rx="4.6"/><circle cx="8.6" cy="8.7" r="1.5"/><path d="m3.6 17 5-4.7 3.5 3.3 3-2.8 5.4 5"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8.2 14.2a4.5 4.5 0 0 0 7.6 0"/><path stroke-width="2.6" d="M9 9.7v.1M15 9.7v.1"/>',
  plane: '<path d="M21 3 10.2 13.8M21 3l-6.8 18-4-7.2L3 9.8z"/>',
  ticket: '<path d="M2.8 7.2a1.7 1.7 0 0 1 1.7-1.7h15a1.7 1.7 0 0 1 1.7 1.7v2.6a2.2 2.2 0 0 0 0 4.4v2.6a1.7 1.7 0 0 1-1.7 1.7h-15a1.7 1.7 0 0 1-1.7-1.7v-2.6a2.2 2.2 0 0 0 0-4.4z"/><path d="M14.8 9.2v.4M14.8 11.9v.3M14.8 14.5v.4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  more: '<path stroke-width="2.8" d="M5.5 12h.01M12 12h.01M18.5 12h.01"/>',
  check: '<path d="m5 12.7 4.6 4.6L19 7.7"/>',
  shop: '<path d="M4.8 11.5V19h14.4v-7.5M3.5 7.6 5.4 4.5h13.2l1.9 3.1v1a2.83 2.83 0 0 1-5.67 0 2.83 2.83 0 0 1-5.66 0 2.83 2.83 0 0 1-5.67 0zM10 19v-4.5h4V19"/>',
  person: '<g fill="currentColor" stroke="none"><circle cx="12" cy="9.3" r="4.2"/><path d="M3.8 21.5a8.2 7 0 0 1 16.4 0v2.5H3.8z"/></g>',
};

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = PATHS[name];
  return svg;
}

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === false || value == null) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'class') el.className = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat().filter(c => c != null && c !== false));
  return el;
}

export function avatar(kind) {
  return h('span', { class: `avatar ${kind}` }, icon(kind === 'shop' ? 'shop' : 'person'));
}
