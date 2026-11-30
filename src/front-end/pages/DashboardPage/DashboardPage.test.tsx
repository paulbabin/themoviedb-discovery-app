// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DashboardSummary } from '../../../back-end/types/MoviesTypes';
import DashboardPage from './DashboardPage';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const populatedSummary: DashboardSummary = {
  catalog: {
    movie_count: 42,
    average_rating: 6.78,
    average_duration_minutes: 107,
  },
  movies: {
    most_popular: {
      title: 'Popular from SQLite',
      poster_path: '/popular.jpg',
      release_date: '2024-05-10',
      popularity: 1036.49,
    },
    top_rated: {
      title: 'Top rated from SQLite',
      poster_path: '/rated.jpg',
      release_date: '2023-02-01',
      vote_average: 9.1,
    },
  },
  profitability: {
    most: {
      title: 'Most profitable from SQLite',
      release_year: 2022,
      poster_path: '/profit.jpg',
      roi_percentage: 69667.36,
    },
    least: {
      title: 'Least profitable from SQLite',
      release_year: 2021,
      poster_path: null,
      roi_percentage: -100,
    },
  },
  genres: {
    represented_count: 19,
    dominant: { genre_name: 'Drame', movie_count: 322 },
    best_simple_rating: {
      genre_name: 'Animation',
      average_simple_rating: 7.41,
    },
    best_weighted_rating: {
      genre_name: 'Animation',
      average_weighted_rating: 7.68,
    },
  },
  countries: {
    most_represented: {
      code: 'US',
      name: 'United States of America',
      movie_count: 725,
    },
  },
};

function mockDashboardResponse(
  summary: DashboardSummary,
  ok = true,
): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn().mockResolvedValue({
    ok,
    status: ok ? 200 : 500,
    json: async () => summary,
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('DashboardPage', () => {
  it('shows loading widgets while retrieving the dashboard aggregates', () => {
    // Arrange: keep the API response pending so the loading state is observable.
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    );

    // Act
    render(<DashboardPage />);

    // Assert: all widgets remain visible and indicate that their data is loading.
    expect(screen.getAllByRole('article')).toHaveLength(12);
    expect(screen.getByText('Chargement du nombre de genres…')).toBeTruthy();
    expect(
      screen.getByText('Chargement du film le plus populaire...'),
    ).toBeTruthy();
    expect(screen.queryByText(/Données d’exemple/)).toBeNull();
  });

  it('renders SQLite results and filters the widgets by category', async () => {
    // Arrange: make the API return representative persisted dashboard data.
    const fetchMock = mockDashboardResponse(populatedSummary);
    render(<DashboardPage />);

    // Act and assert: wait for actual API values and confirm all twelve cards render.
    expect(
      await screen.findByRole('heading', { name: 'Popular from SQLite' }),
    ).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith('/api/dashboard');
    expect(screen.getAllByRole('article')).toHaveLength(12);
    expect(screen.getByText('42 films disponibles en base.')).toBeTruthy();
    expect(screen.getByText(/69.667,36/)).toBeTruthy();
    expect(screen.getByText(/-100,00 %/)).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Top rated from SQLite' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Most profitable from SQLite' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Least profitable from SQLite' }),
    ).toBeTruthy();
    expect(screen.getByText('Drame')).toBeTruthy();
    expect(screen.getByText('United States of America')).toBeTruthy();
    expect(
      screen
        .getByRole('img', { name: 'Affiche de Popular from SQLite' })
        .getAttribute('src'),
    ).toBe('https://image.tmdb.org/t/p/w300/popular.jpg');

    fireEvent.click(screen.getByRole('button', { name: 'Genres' }));
    expect(screen.getAllByRole('article')).toHaveLength(4);
    expect(
      screen
        .getByRole('button', { name: 'Genres' })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    expect(
      screen.queryByRole('article', { name: 'Film le plus populaire' }),
    ).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Tous' }));
    expect(screen.getAllByRole('article')).toHaveLength(12);

    for (const { category, count } of [
      { category: 'Films', count: 4 },
      { category: 'Catalogue', count: 3 },
      { category: 'Pays', count: 1 },
    ]) {
      fireEvent.click(screen.getByRole('button', { name: category }));
      expect(screen.getAllByRole('article')).toHaveLength(count);
    }

    fireEvent.click(screen.getByRole('button', { name: 'Tous' }));
    expect(screen.getAllByRole('article')).toHaveLength(12);
  });

  it('distinguishes empty catalogue values from a valid zero genre count', async () => {
    // Arrange: unknown catalog metrics are null, while the genre count is a real zero.
    const emptySummary: DashboardSummary = {
      catalog: {
        movie_count: 0,
        average_rating: null,
        average_duration_minutes: null,
      },
      movies: { most_popular: null, top_rated: null },
      profitability: { most: null, least: null },
      genres: {
        represented_count: 0,
        dominant: null,
        best_simple_rating: null,
        best_weighted_rating: null,
      },
      countries: { most_represented: null },
    };
    mockDashboardResponse(emptySummary);

    // Act
    render(<DashboardPage />);

    // Assert: missing values use empty states and zero remains an explicit count.
    expect(
      await screen.findByText('Aucun film n’est disponible en base.'),
    ).toBeTruthy();
    expect(
      screen.getByText('Aucune note disponible pour le catalogue.'),
    ).toBeTruthy();
    expect(
      screen.getByLabelText('Nombre de genres représentés : 0 genres'),
    ).toBeTruthy();
    expect(screen.getByText('Aucun genre connu.')).toBeTruthy();
    expect(screen.queryByText('0,00 / 10')).toBeNull();
  });

  it('shows explicit error states when the dashboard API fails', async () => {
    // Arrange
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockDashboardResponse(populatedSummary, false);

    // Act
    render(<DashboardPage />);

    // Assert: failed API requests do not fall back to demo values or a success state.
    expect(
      await screen.findByText('Impossible de charger le nombre de genres.'),
    ).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(12);
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
    expect(screen.queryByText('42 films disponibles en base.')).toBeNull();
  });

  it('ignores a late API result after the dashboard unmounts', async () => {
    // Arrange: leave the summary request pending until after the page is removed.
    let resolveSummary: (summary: DashboardSummary) => void = () => {};
    const request = new Promise<DashboardSummary>((resolve) => {
      resolveSummary = resolve;
    });
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    const { unmount } = render(
      <DashboardPage loadDashboardSummary={() => request} />,
    );

    // Act: resolve the request after cleanup has marked the effect inactive.
    unmount();
    await act(async () => {
      resolveSummary(populatedSummary);
      await request;
    });

    // Assert: the obsolete response is ignored without logging an error.
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('does not report a request failure after the dashboard unmounts', async () => {
    // Arrange: create a request that will reject after its component is cleaned up.
    let rejectSummary: (error: Error) => void = () => {};
    const request = new Promise<DashboardSummary>((_resolve, reject) => {
      rejectSummary = reject;
    });
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    const { unmount } = render(
      <DashboardPage loadDashboardSummary={() => request} />,
    );

    // Act
    unmount();
    await act(async () => {
      rejectSummary(new Error('Late failure'));
      await request.catch(() => {});
    });

    // Assert
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('ignores a late API error after the dashboard unmounts', async () => {
    // Arrange: make the summary request reject after the effect has been cleaned up.
    let rejectSummary: (error: Error) => void = () => {};
    const request = new Promise<DashboardSummary>((_resolve, reject) => {
      rejectSummary = reject;
    });
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    const { unmount } = render(
      <DashboardPage loadDashboardSummary={() => request} />,
    );

    // Act
    unmount();
    await act(async () => {
      rejectSummary(new Error('Late failure'));
      await request.catch(() => {});
    });

    // Assert
    expect(consoleError).not.toHaveBeenCalled();
  });
});
