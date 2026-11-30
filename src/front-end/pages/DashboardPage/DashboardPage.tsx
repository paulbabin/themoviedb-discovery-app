import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Country } from '../../../back-end/types/Country';
import type { Movie } from '../../../back-end/types/MoviesTypes';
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

const demoMovie: Movie = {
  id: 123,
  title: 'The Highest Rated Movie',
  original_title: 'The Highest Rated Movie',
  original_language: 'en',
  overview: 'Exemple de film pour illustrer les widgets du tableau de bord.',
  popularity: 1036.49,
  vote_average: 9.1,
  vote_count: 2500,
  release_date: '2024-05-10',
  poster_path: '',
  backdrop_path: null,
  genre_ids: [18],
};

const exampleCountry: Country = {
  code: 'US',
  name: 'United States of America',
};

const widgets: DashboardWidget[] = [
  {
    id: 'movies-in-database',
    category: 'catalog',
    content: <MoviesInDatabaseWidget state="ready" count={42} />,
  },
  {
    id: 'average-rating',
    category: 'catalog',
    content: (
      <AverageMovieRatingWidget
        state="ready"
        averageRating={6.78}
        calculation="simple"
      />
    ),
  },
  {
    id: 'average-duration',
    category: 'catalog',
    content: <AverageMovieDurationWidget state="ready" averageMinutes={107} />,
  },
  {
    id: 'most-popular-movie',
    category: 'movies',
    content: (
      <MostPopularMovieWidget
        status="ready"
        movie={{
          title: 'Example Movie',
          poster_path: '',
          release_date: '2024-05-10',
          popularity: 1036.49,
        }}
      />
    ),
  },
  {
    id: 'top-rated-movie',
    category: 'movies',
    content: <TopRatedMovieWidget state="ready" movie={demoMovie} />,
  },
  {
    id: 'most-profitable-movie',
    category: 'movies',
    content: (
      <MostProfitableMovieWidget
        state="ready"
        movie={{
          title: 'The Example',
          release_year: 2024,
          poster_path: null,
          roi_percentage: 69667.36,
        }}
      />
    ),
  },
  {
    id: 'least-profitable-movie',
    category: 'movies',
    content: (
      <LeastProfitableMovieWidget
        state="ready"
        movie={{
          title: 'The Example',
          release_year: 2024,
          poster_path: null,
          roi_percentage: -100,
        }}
      />
    ),
  },
  {
    id: 'genres-represented',
    category: 'genres',
    content: (
      <GenresRepresentedWidget state="ready" data={{ genre_count: 19 }} />
    ),
  },
  {
    id: 'dominant-genre',
    category: 'genres',
    content: (
      <DominantGenreWidget
        state="ready"
        data={{ genre_name: 'Drame', movie_count: 322 }}
      />
    ),
  },
  {
    id: 'best-rated-genre',
    category: 'genres',
    content: (
      <BestRatedGenreWidget
        state="ready"
        data={{ genre_name: 'Animation', average_simple_rating: 7.41 }}
      />
    ),
  },
  {
    id: 'best-weighted-rated-genre',
    category: 'genres',
    content: (
      <BestWeightedRatedGenreWidget
        state="ready"
        data={{ genre_name: 'Animation', average_weighted_rating: 7.68 }}
      />
    ),
  },
  {
    id: 'most-represented-country',
    category: 'countries',
    content: (
      <MostRepresentedCountryWidget
        state="ready"
        country={exampleCountry}
        movieCount={725}
      />
    ),
  },
];

const categories: { id: DashboardCategory; label: string }[] = [
  { id: 'all', label: 'Tous' },
  { id: 'catalog', label: 'Catalogue' },
  { id: 'movies', label: 'Films' },
  { id: 'genres', label: 'Genres' },
  { id: 'countries', label: 'Pays' },
];

export default function DashboardPage() {
  const [selectedCategory, setSelectedCategory] =
    useState<DashboardCategory>('all');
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
        <p className="dashboard-page__notice" role="note">
          Données d’exemple pour la démonstration — elles ne proviennent pas du
          catalogue réel.
        </p>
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
