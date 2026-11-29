import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { QrCode } from './QrCode';

describe('QrCode', () => {
  it('draws the code locally as one SVG path with an accessible name', () => {
    render(<QrCode value="otpauth://totp/X?secret=JBSWY3DPEHPK3PXP" label="QR code" />);
    const svg = screen.getByRole('img', { name: 'QR code' });
    const d = svg.querySelector('path')!.getAttribute('d')!;
    expect(d.length).toBeGreaterThan(500);
    // Version 3 or 4 symbol (29 or 33 modules) plus an 8-module quiet zone.
    expect(['0 0 37 37', '0 0 41 41']).toContain(svg.getAttribute('viewBox'));
  });
});
