import { create } from 'qrcode';
import { useMemo } from 'react';

// Drawn in the browser from the otpauth:// URI (owner decision D1): the secret never leaves this page.
// Rendered as one SVG path, so no HTML string is injected.
export function QrCode({ value, label }: { value: string; label: string }) {
  const { size, path } = useMemo(() => {
    const m = create(value, { errorCorrectionLevel: 'M' }).modules;
    let d = '';
    for (let r = 0; r < m.size; r++)
      for (let c = 0; c < m.size; c++) if (m.get(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
    return { size: m.size + 8, path: d }; // 4-module quiet zone on each side
  }, [value]);
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className="h-56 w-56 border border-line bg-white"
    >
      <path d={path} fill="#121417" />
    </svg>
  );
}
