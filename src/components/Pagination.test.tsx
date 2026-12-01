import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderAt } from '../test/render';
import { pageWindow } from './page-window';
import { Pagination } from './Pagination';

describe('Pagination (S1.3b-P1)', () => {
  it('shows the first, last, current and neighbouring pages, with gaps', () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
    expect(pageWindow(5, 10)).toEqual([1, 'gap', 4, 5, 6, 'gap', 10]);
    expect(pageWindow(10, 10)).toEqual([1, 'gap', 9, 10]);
    expect(pageWindow(2, 4)).toEqual([1, 2, 3, 4]);
  });

  it('marks the current page, keeps the range, and disables the edge it is at', () => {
    renderAt('/x', <Pagination page={1} perPage={20} total={45} hrefFor={(p) => `?page=${p}`} />);
    const nav = screen.getByRole('navigation', { name: 'Pages' });
    expect(nav).toHaveTextContent('1–20 of 45');
    expect(within(nav).getByRole('link', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).queryByRole('link', { name: /Previous/ })).toBeNull();
    expect(within(nav).getByText('Previous').closest('[aria-disabled]')).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(within(nav).getByRole('link', { name: /Next/ })).toHaveAttribute('href', '/x?page=2');
  });

  it('shows only the range for a single page or none', () => {
    renderAt('/x', <Pagination page={1} perPage={20} total={0} hrefFor={(p) => `?page=${p}`} />);
    expect(screen.getByRole('navigation', { name: 'Pages' })).toHaveTextContent('0–0 of 0');
    expect(screen.queryByRole('link')).toBeNull();
  });
});
