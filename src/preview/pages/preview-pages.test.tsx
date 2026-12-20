import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderAt } from '../../test/render';
import { previewNav } from '../nav';
import { previewRoutes } from '../routes';
import { Component as Content } from './ContentPage';
import { Component as Events } from './EventsPage';
import { Component as Moderation } from './ModerationPage';
import { Component as Rules } from './RulesPage';

const pages = [
  ['Destinations and routes', Content],
  ['Moderation queue', Moderation],
  ['Recommendation rules', Rules],
  ['Events', Events],
] as const;

describe('staff portal preview', () => {
  it.each(pages)(
    '%s: labelled as demonstration data, every action disabled with its stage',
    (title, Page) => {
      renderAt('/x', <Page />);
      expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
      expect(screen.getByText('Demonstration data')).toBeInTheDocument();
      const buttons = screen.getAllByRole('button');
      expect(buttons.length).toBeGreaterThan(0);
      for (const b of buttons) {
        expect(b).toBeDisabled();
        expect(b).toHaveAccessibleDescription(/^Available when .+ is built\.$/);
      }
    },
  );

  it('shows missing values instead of hiding them, and review age in words', () => {
    renderAt('/x', <Content />);
    expect(screen.getByText('route, cost estimate, season')).toBeInTheDocument();
    expect(screen.getAllByText('Review overdue').length).toBeGreaterThan(0);
  });

  it('every navigation item has a route, and every route sits under /preview', () => {
    expect(previewNav.map((n) => n.to).sort()).toEqual(previewRoutes.map((r) => r.path).sort());
    expect(previewRoutes.every((r) => r.path!.startsWith('/preview/'))).toBe(true);
  });
});
