import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { DashboardSummary } from '../../../back-end/types/MoviesTypes';
import AverageMovieDurationWidget from '../../components/AverageMovieDurationWidget/AverageMovieDurationWidget';
import AverageMovieRatingWidget from '../../components/AverageMovieRatingWidget/AverageMovieRatingWidget';
import BestRatedGenreWidget from '../../components/BestRatedGenreWidget/BestRatedGenreWidget';
import BestWeightedRatedGenreWidget from '../../components/BestWeightedRatedGenreWidget/BestWeightedRatedGenreWidget';
import DominantGenreWidget from '../../components/DominantGenreWidget/DominantGenreWidget';
import GenresRepresentedWidget from '../../components/GenresRepresentedWidget/GenresRepresentedWidget';
import LeastProfitableMovieWidget from '../../components/LeastProfitableMovieWidget/LeastProfitableMovieWidget';
import MostPopularMovieWidget from '../../components/MostPopularMovieWidget/MostPopularMovieWidget';
import MostProfitableMovieWidget from '../../components/MostProfitableMovieWidget/MostProfitableMovieWidget';
import MostRepresentedCountryWidget from '../../components/MostRepresentedCountryWidget/MostRepresentedCountryWidget';
import MoviesInDatabaseWidget from '../../components/MoviesInDatabaseWidget/MoviesInDatabaseWidget';
import TopRatedMovieWidget from '../../components/TopRatedMovieWidget/TopRatedMovieWidget';
import './DashboardPage.css';

type DashboardCategory = 'all' | 'catalog' | 'movies' | 'genres' | 'countries';

type DashboardWidget = {
  id: string;
  category: Exclude<DashboardCategory, 'all'>;
  content: ReactNode;
};

type DashboardLoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: DashboardSummary };

export type DashboardPageProps = {
  loadDashboardSummary?: () => Promise<DashboardSummary>;
};

function requestDashboardSummary(): Promise<DashboardSummary> {
  return fetch('/api/dashboard').then((response) => {
    if (!response.ok) {
      throw new Error(`Dashboard API returned ${response.status}`);
    }
    return response.json() as Promise<DashboardSummary>;
  });
}

function createStateWidgets(state: 'loading' | 'error'): DashboardWidget[] {
  const movieStatus = state === 'loading' ? 'loading' : 'error';

  return [
    {
      id: 'movies-in-database',
      category: 'catalog',
      content: <MoviesInDatabaseWidget state={movieStatus} />,
    },
    {
      id: 'average-rating',
      category: 'catalog',
      content: <AverageMovieRatingWidget state={state} />,
    },
    {
      id: 'average-duration',
      category: 'catalog',
      content: <AverageMovieDurationWidget state={state} />,
    },
    {
      id: 'most-popular-movie',
      category: 'movies',
      content: <MostPopularMovieWidget status={movieStatus} />,
    },
    {
      id: 'top-rated-movie',
      category: 'movies',
      content: <TopRatedMovieWidget state={state} />,
    },
    {
      id: 'most-profitable-movie',
      category: 'movies',
      content: <MostProfitableMovieWidget state={state} />,
    },
    {
      id: 'least-profitable-movie',
      category: 'movies',
      content: <LeastProfitableMovieWidget state={state} />,
    },
    {
      id: 'genres-represented',
      category: 'genres',
      content: <GenresRepresentedWidget state={state} />,
    },
    {
      id: 'dominant-genre',
      category: 'genres',
      content: <DominantGenreWidget state={state} />,
    },
    {
      id: 'best-rated-genre',
      category: 'genres',
      content: <BestRatedGenreWidget state={state} />,
    },
    {
      id: 'best-weighted-rated-genre',
      category: 'genres',
      content: <BestWeightedRatedGenreWidget state={state} />,
    },
    {
      id: 'most-represented-country',
      category: 'countries',
      content: <MostRepresentedCountryWidget state={state} />,
    },
  ];
}

function createReadyWidgets(data: DashboardSummary): DashboardWidget[] {
  return [
    {
      id: 'movies-in-database',
      category: 'catalog',
      content:
        data.catalog.movie_count === 0 ? (
          <MoviesInDatabaseWidget state="empty" />
        ) : (
          <MoviesInDatabaseWidget
            state="ready"
            count={data.catalog.movie_count}
          />
        ),
    },
    {
      id: 'average-rating',
      category: 'catalog',
      content:
        data.catalog.average_rating === null ? (
          <AverageMovieRatingWidget state="empty" />
        ) : (
          <AverageMovieRatingWidget
            state="ready"
            averageRating={data.catalog.average_rating}
            calculation="simple"
          />
        ),
    },
    {
      id: 'average-duration',
      category: 'catalog',
      content:
        data.catalog.average_duration_minutes === null ? (
          <AverageMovieDurationWidget state="empty" />
        ) : (
          <AverageMovieDurationWidget
            state="ready"
            averageMinutes={data.catalog.average_duration_minutes}
          />
        ),
    },
    {
      id: 'most-popular-movie',
      category: 'movies',
      content:
        data.movies.most_popular === null ? (
          <MostPopularMovieWidget status="empty" />
        ) : (
          <MostPopularMovieWidget
            status="ready"
            movie={data.movies.most_popular}
          />
        ),
    },
    {
      id: 'top-rated-movie',
      category: 'movies',
      content:
        data.movies.top_rated === null ? (
          <TopRatedMovieWidget state="empty" />
        ) : (
          <TopRatedMovieWidget state="ready" movie={data.movies.top_rated} />
        ),
    },
    {
      id: 'most-profitable-movie',
      category: 'movies',
      content:
        data.profitability.most === null ? (
          <MostProfitableMovieWidget state="empty" />
        ) : (
          <MostProfitableMovieWidget
            state="ready"
            movie={data.profitability.most}
          />
        ),
    },
    {
      id: 'least-profitable-movie',
      category: 'movies',
      content:
        data.profitability.least === null ? (
          <LeastProfitableMovieWidget state="empty" />
        ) : (
          <LeastProfitableMovieWidget
            state="ready"
            movie={data.profitability.least}
          />
        ),
    },
    {
      id: 'genres-represented',
      category: 'genres',
      content: (
        <GenresRepresentedWidget
          state="ready"
          data={{ genre_count: data.genres.represented_count }}
        />
      ),
    },
    {
      id: 'dominant-genre',
      category: 'genres',
      content:
        data.genres.dominant === null ? (
          <DominantGenreWidget state="empty" />
        ) : (
          <DominantGenreWidget state="ready" data={data.genres.dominant} />
        ),
    },
    {
      id: 'best-rated-genre',
      category: 'genres',
      content:
        data.genres.best_simple_rating === null ? (
          <BestRatedGenreWidget state="empty" />
        ) : (
          <BestRatedGenreWidget
            state="ready"
            data={data.genres.best_simple_rating}
          />
        ),
    },
    {
      id: 'best-weighted-rated-genre',
      category: 'genres',
      content:
        data.genres.best_weighted_rating === null ? (
          <BestWeightedRatedGenreWidget state="empty" />
        ) : (
          <BestWeightedRatedGenreWidget
            state="ready"
            data={data.genres.best_weighted_rating}
          />
        ),
    },
    {
      id: 'most-represented-country',
      category: 'countries',
      content:
        data.countries.most_represented === null ? (
          <MostRepresentedCountryWidget state="empty" />
        ) : (
          <MostRepresentedCountryWidget
            state="ready"
            country={{
              code: data.countries.most_represented.code,
              name: data.countries.most_represented.name,
            }}
            movieCount={data.countries.most_represented.movie_count}
          />
        ),
    },
  ];
}

const categories: { id: DashboardCategory; label: string }[] = [
  { id: 'all', label: 'Tous' },
  { id: 'catalog', label: 'Catalogue' },
  { id: 'movies', label: 'Films' },
  { id: 'genres', label: 'Genres' },
  { id: 'countries', label: 'Pays' },
];

export default function DashboardPage({
  loadDashboardSummary = requestDashboardSummary,
}: DashboardPageProps = {}) {
  const [selectedCategory, setSelectedCategory] =
    useState<DashboardCategory>('all');
  const [loadState, setLoadState] = useState<DashboardLoadState>({
    status: 'loading',
  });

  useEffect(() => {
    let active = true;

    loadDashboardSummary()
      .then((data) => {
        if (active) setLoadState({ status: 'ready', data });
      })
      .catch((error: unknown) => {
        if (active) {
          console.error('Error loading dashboard data:', error);
          setLoadState({ status: 'error' });
        }
      });

    return () => {
      active = false;
    };
  }, [loadDashboardSummary]);

  const widgets =
    loadState.status === 'ready'
      ? createReadyWidgets(loadState.data)
      : createStateWidgets(loadState.status);
  const visibleWidgets =
    selectedCategory === 'all'
      ? widgets
      : widgets.filter((widget) => widget.category === selectedCategory);

  return (
    <main className="app-shell dashboard-page">
      <header className="app-header dashboard-page__header">
        <h1>Tableau de bord des films</h1>
        <h2>
          Retrouvez les indicateurs du catalogue, des films, de leurs genres et
          de leurs pays de production.
        </h2>
      </header>

      <section
        className="dashboard-page__section"
        aria-labelledby="dashboard-widgets-title"
      >
        <div className="dashboard-page__section-header">
          <h2 id="dashboard-widgets-title">Indicateurs</h2>
          <div
            className="dashboard-page__filters"
            role="group"
            aria-label="Filtrer les widgets par catégorie"
          >
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                aria-controls="dashboard-widget-grid"
                aria-pressed={selectedCategory === category.id}
                onClick={() => setSelectedCategory(category.id)}
              >
                {category.label}
              </button>
            ))}
          </div>
        </div>
        <div
          className="dashboard-page__grid"
          id="dashboard-widget-grid"
          aria-live="polite"
        >
          {visibleWidgets.map((widget) => (
            <div className="dashboard-page__widget" key={widget.id}>
              {widget.content}
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
