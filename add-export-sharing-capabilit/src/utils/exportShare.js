===
import { encode as lzEncode, decode as lzDecode } from 'lz-string';

export function exportAsPNG(chartEl, filename = 'chart.png') {
  if (!chartEl) return;
  const svg = chartEl.querySelector('svg');
  if (!svg) return;
  const serializer = new XMLSerializer();
  const svgStr = serializer.serializeToString(svg);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const img = new Image();
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  img.onload = () => {
    const scale = 2;
    canvas.width = img.naturalWidth * scale;
    canvas.height = img.naturalHeight * scale;
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0);
    URL.revokeObjectURL(url);
    const a = document.createElement('a');
    a.download = filename;
    a.href = canvas.toDataURL('image/png');
    a.click();
  };
  img.src = url;
}

export function exportAsSVG(chartEl, filename = 'chart.svg') {
  if (!chartEl) return;
  const svg = chartEl.querySelector('svg');
  if (!svg) return;
  const serializer = new XMLSerializer();
  const svgStr = serializer.serializeToString(svg);
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const a = document.createElement('a');
  a.download = filename;
  a.href = URL.createObjectURL(blob);
  a.click();
}

export function encodeShareData(data) {
  const json = JSON.stringify(data);
  return lzEncode(json);
}

export function decodeShareData(compressed) {
  const json = lzDecode(compressed);
  return json ? JSON.parse(json) : null;
}

export function buildShareURL(data, baseURL = window.location.origin) {
  const compressed = encodeShareData(data);
  return `${baseURL}/share#${encodeURIComponent(compressed)}`;
}

export function readShareURL() {
  const hash = window.location.hash.slice(1);
  if (!hash) return null;
  try {
    return decodeShareData(decodeURIComponent(hash));
  } catch {
    return null;
  }
}

export async function persistSharedPrompt(data) {
  const compressed = encodeShareData(data);
  const res = await fetch('/api/share', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: compressed }),
  });
  if (!res.ok) throw new Error(`Persist failed: ${res.status}`);
  const { id } = await res.json();
  return id;
}

export async function loadSharedPrompt(id) {
  const res = await fetch(`/api/share/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error(`Load failed: ${res.status}`);
  const { data } = await res.json();
  return decodeShareData(data);
}