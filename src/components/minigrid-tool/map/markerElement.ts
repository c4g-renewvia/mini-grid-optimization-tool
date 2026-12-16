import type { MiniGridNode } from '@/types/minigrid';

type MarkerType = MiniGridNode['type'];

const ICON_BASE_URL = 'http://maps.google.com/mapfiles/ms/icons/';

const MARKER_STYLES: Record<
  string,
  { icon: string; labelColor: string; size: number; fontSize: string }
> = {
  source: {
    icon: 'green-dot.png',
    labelColor: '#00ff00',
    size: 40,
    fontSize: '13px',
  },
  terminal: {
    icon: 'blue-dot.png',
    labelColor: 'white',
    size: 25,
    fontSize: '8',
  },
  pole: {
    icon: 'yellow-dot.png',
    labelColor: '#ffff99',
    size: 28,
    fontSize: '11px',
  },
};
const DEFAULT_MARKER_STYLE = {
  icon: 'red-dot.png',
  labelColor: 'white',
  size: 36,
  fontSize: '13px',
};

export function toLiteral(
  pos: google.maps.marker.AdvancedMarkerElement['position']
): google.maps.LatLngLiteral | null {
  if (!pos) return null;
  if (typeof pos.lat === 'function' && typeof pos.lng === 'function') {
    return { lat: pos.lat(), lng: pos.lng() };
  }
  return { lat: pos.lat as number, lng: pos.lng as number };
}

export function getMarkerTitle(name: string, type?: MarkerType) {
  return type && !name.toLowerCase().includes(`(${type}`)
    ? `${name} (${type})`
    : name;
}

function buildDeleteButton() {
  const btn = document.createElement('button');
  btn.textContent = '×';
  Object.assign(btn.style, {
    position: 'absolute',
    top: '-4px',
    right: '-4px',
    background: '#ef4444',
    color: 'white',
    border: 'none',
    borderRadius: '9999px',
    width: '18px',
    height: '18px',
    fontSize: '14px',
    lineHeight: '1',
    cursor: 'pointer',
    boxShadow: '0 2px 6px rgba(0,0,0,0.4)',
    zIndex: '100',
    pointerEvents: 'auto',
    opacity: '0', // revealed on hover
    transition: 'opacity 0.2s ease-in-out',
  });
  return btn;
}

interface MarkerContentOptions {
  name: string;
  type?: MarkerType;
  showLabel: boolean;
  onDelete: () => void;
}

/** Icon + hover-only delete button + name label, as the AdvancedMarkerElement content. */
export function buildMarkerContent({
  name,
  type = 'terminal',
  showLabel,
  onDelete,
}: MarkerContentOptions) {
  const style = MARKER_STYLES[type] ?? DEFAULT_MARKER_STYLE;

  const content = document.createElement('div');
  Object.assign(content.style, {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    position: 'relative',
    pointerEvents: 'auto',
    transform: 'translate(0%, 25%)',
  });

  const iconWrapper = document.createElement('div');
  Object.assign(iconWrapper.style, {
    position: 'relative',
    width: '44px',
    height: '44px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  });

  const iconImg = document.createElement('img');
  iconImg.src = ICON_BASE_URL + style.icon;
  iconImg.style.width = `${style.size}px`;
  iconImg.style.height = `${style.size}px`;
  iconImg.style.pointerEvents = 'none';
  iconWrapper.appendChild(iconImg);

  const deleteBtn = buildDeleteButton();
  content.addEventListener('mouseenter', () => {
    deleteBtn.style.opacity = '1';
  });
  content.addEventListener('mouseleave', () => {
    deleteBtn.style.opacity = '0';
  });
  deleteBtn.addEventListener('click', (e) => {
    e.stopImmediatePropagation();
    e.preventDefault();
    onDelete();
  });
  iconWrapper.appendChild(deleteBtn);

  const label = document.createElement('span');
  label.textContent = name;
  Object.assign(label.style, {
    color: style.labelColor,
    fontSize: style.fontSize,
    fontWeight: 'bold',
    textShadow: '0 0 3px black',
    pointerEvents: 'none',
  });
  label.dataset.markerLabel = 'true';
  if (!showLabel) label.style.display = 'none';

  content.appendChild(iconWrapper);
  content.appendChild(label);
  return content;
}

export function setMarkerLabelVisible(
  marker: google.maps.marker.AdvancedMarkerElement,
  visible: boolean
) {
  const label = (
    marker.content as HTMLElement | null
  )?.querySelector<HTMLElement>('[data-marker-label]');
  if (label) label.style.display = visible ? '' : 'none';
}

export function buildEdgeLengthLabel(text: string) {
  const el = document.createElement('div');
  el.className = 'edge-length-label';
  Object.assign(el.style, {
    background: 'rgba(0, 0, 0, 0.75)',
    color: 'white',
    fontSize: '11px',
    fontWeight: '600',
    padding: '2px 6px',
    borderRadius: '9999px',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
    userSelect: 'none',
    boxShadow: '0 1px 3px rgba(0,0,0,0.4)',
    border: '1px solid rgba(255,255,255,0.2)',
  });
  el.textContent = text;
  return el;
}
