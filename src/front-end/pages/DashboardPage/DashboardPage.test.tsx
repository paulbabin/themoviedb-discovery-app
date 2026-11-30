// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import DashboardPage from './DashboardPage';

afterEach(cleanup);

describe('DashboardPage', () => {
  it('renders all twelve dashboard widgets by default', () => {
    // Arrange and act: render the dashboard in its default all-widgets view.
    render(<DashboardPage />);

    // Assert: the dashboard announces its example data and each widget is visible.
    expect(
      screen.getByText(/Données d’exemple pour la démonstration/),
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Tableau de bord des films',
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Indicateurs' }),
    ).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(12);
    expect(
      screen.getByRole('article', { name: 'Film le plus populaire' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Genre dominant' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Films en base' }),
    ).toBeTruthy();
  });

  it('filters widgets by category and restores the complete dashboard', () => {
    // Arrange
    render(<DashboardPage />);

    // Act: filter to genre widgets, then return to all widgets.
    fireEvent.click(screen.getByRole('button', { name: 'Genres' }));

    // Assert: the selected filter shows all four genre widgets.
    expect(
      screen
        .getByRole('button', { name: 'Genres' })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    expect(screen.getAllByRole('article')).toHaveLength(4);
    expect(
      screen.getByRole('heading', { level: 2, name: 'Genres représentés' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Meilleure note pondérée',
      }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('article', { name: 'Film le plus populaire' }),
    ).toBeNull();

    for (const { category, count } of [
      { category: 'Films', count: 4 },
      { category: 'Catalogue', count: 3 },
      { category: 'Pays', count: 1 },
    ]) {
      fireEvent.click(screen.getByRole('button', { name: category }));
      expect(screen.getAllByRole('article')).toHaveLength(count);
    }

    fireEvent.click(screen.getByRole('button', { name: 'Tous' }));
    expect(
      screen.getByRole('button', { name: 'Tous' }).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(screen.getAllByRole('article')).toHaveLength(12);
  });
});
