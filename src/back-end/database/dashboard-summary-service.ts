import type { DatabaseSync } from 'node:sqlite';
import type {
  BestRatedGenreWidgetData,
  BestWeightedRatedGenreWidgetData,
  DashboardPopularMovie,
  DashboardSummary,
  DashboardTopRatedMovie,
  DominantGenreWidgetData,
  MostProfitableMovieWidgetData,
} from '../types/MoviesTypes';

const WEIGHTED_RATING_REFERENCE = 50;

type CatalogRow = {
  movie_count: number;
  average_rating: number | null;
  average_duration_minutes: number | null;
};

type PopularMovieRow = DashboardPopularMovie;
type TopRatedMovieRow = DashboardTopRatedMovie;
type ProfitabilityRow = MostProfitableMovieWidgetData;
type GenreCountRow = { genre_count: number };
type DominantGenreRow = {
  genre_name: string;
  movie_count: number;
};
type GenreRatingRow = {
  genre_name: string;
  movie_count: number;
  average_rating: number;
};
type CountryRow = {
  code: string;
  name: string;
  movie_count: number;
};

function getCatalogSummary(database: DatabaseSync): CatalogRow {
  return database
    .prepare(`
      SELECT
        COUNT(*) AS movie_count,
        AVG(
          CASE
            WHEN vote_average > 0 AND vote_average <= 10 AND vote_count > 0
            THEN vote_average
          END
        ) AS average_rating,
        AVG(CASE WHEN runtime_minutes > 0 THEN runtime_minutes END)
          AS average_duration_minutes
      FROM movies
    `)
    .get() as CatalogRow;
}

function getMostPopularMovie(
  database: DatabaseSync,
): DashboardPopularMovie | null {
  return (
    (database
      .prepare(`
        SELECT title, poster_path, release_date, popularity
        FROM movies
        WHERE popularity IS NOT NULL
        ORDER BY popularity DESC, id ASC
        LIMIT 1
      `)
      .get() as PopularMovieRow | undefined) ?? null
  );
}

function getTopRatedMovie(
  database: DatabaseSync,
): DashboardTopRatedMovie | null {
  return (
    (database
      .prepare(`
        SELECT title, poster_path, release_date, vote_average
        FROM movies
        WHERE vote_average > 0 AND vote_average <= 10 AND vote_count > 0
        ORDER BY vote_average DESC, vote_count DESC, id ASC
        LIMIT 1
      `)
      .get() as TopRatedMovieRow | undefined) ?? null
  );
}

function getProfitabilityCandidates(
  database: DatabaseSync,
  order: 'ASC' | 'DESC',
): ProfitabilityRow | null {
  return (
    (database
      .prepare(`
        SELECT
          title,
          release_year,
          poster_path,
          ((revenue - budget) * 100.0) / budget AS roi_percentage
        FROM movies
        WHERE budget > 0 AND revenue IS NOT NULL AND revenue >= 0
        ORDER BY roi_percentage ${order}, id ASC
        LIMIT 1
      `)
      .get() as ProfitabilityRow | undefined) ?? null
  );
}

function getRepresentedGenreCount(database: DatabaseSync): number {
  const row = database
    .prepare('SELECT COUNT(DISTINCT genre_id) AS genre_count FROM movie_genres')
    .get() as GenreCountRow;
  return row.genre_count;
}

function getDominantGenre(
  database: DatabaseSync,
): DominantGenreWidgetData | null {
  return (
    (database
      .prepare(`
        SELECT g.name AS genre_name, COUNT(DISTINCT mg.movie_id) AS movie_count
        FROM genres AS g
        INNER JOIN movie_genres AS mg ON mg.genre_id = g.id
        WHERE TRIM(g.name) <> ''
        GROUP BY g.id, g.name
        ORDER BY movie_count DESC, g.name COLLATE NOCASE ASC, g.id ASC
        LIMIT 1
      `)
      .get() as DominantGenreRow | undefined) ?? null
  );
}

function getGenreRatings(database: DatabaseSync): GenreRatingRow[] {
  return database
    .prepare(`
      SELECT
        g.name AS genre_name,
        COUNT(DISTINCT m.id) AS movie_count,
        AVG(m.vote_average) AS average_rating
      FROM genres AS g
      INNER JOIN movie_genres AS mg ON mg.genre_id = g.id
      INNER JOIN movies AS m ON m.id = mg.movie_id
      WHERE
        TRIM(g.name) <> ''
        AND m.vote_average > 0
        AND m.vote_average <= 10
        AND m.vote_count > 0
      GROUP BY g.id, g.name
      ORDER BY average_rating DESC, g.name COLLATE NOCASE ASC, g.id ASC
    `)
    .all() as GenreRatingRow[];
}

function getBestSimpleGenreRating(
  genreRatings: GenreRatingRow[],
): BestRatedGenreWidgetData | null {
  const best = genreRatings[0];
  return best
    ? {
        genre_name: best.genre_name,
        average_simple_rating: best.average_rating,
      }
    : null;
}

function getBestWeightedGenreRating(
  genreRatings: GenreRatingRow[],
  catalogAverageRating: number | null,
): BestWeightedRatedGenreWidgetData | null {
  if (catalogAverageRating === null) {
    return null;
  }

  const [firstGenre, ...remainingGenres] = genreRatings;
  if (!firstGenre) {
    return null;
  }

  const calculateWeightedRating = (genre: GenreRatingRow): number => {
    return (
      (genre.movie_count / (genre.movie_count + WEIGHTED_RATING_REFERENCE)) *
        genre.average_rating +
      (WEIGHTED_RATING_REFERENCE /
        (genre.movie_count + WEIGHTED_RATING_REFERENCE)) *
        catalogAverageRating
    );
  };

  const best = remainingGenres.reduce(
    (currentBest, genre) => {
      const weightedRating = calculateWeightedRating(genre);
      return weightedRating > currentBest.weighted_rating
        ? { genre_name: genre.genre_name, weighted_rating: weightedRating }
        : currentBest;
    },
    {
      genre_name: firstGenre.genre_name,
      weighted_rating: calculateWeightedRating(firstGenre),
    },
  );

  return {
    genre_name: best.genre_name,
    average_weighted_rating: best.weighted_rating,
  };
}

function getMostRepresentedCountry(database: DatabaseSync): CountryRow | null {
  return (
    (database
      .prepare(`
        SELECT
          c.code,
          c.name,
          COUNT(DISTINCT pc.movie_id) AS movie_count
        FROM countries AS c
        INNER JOIN production_countries AS pc ON pc.country_code = c.code
        WHERE TRIM(c.name) <> ''
        GROUP BY c.code, c.name
        ORDER BY movie_count DESC, c.name COLLATE NOCASE ASC, c.code ASC
        LIMIT 1
      `)
      .get() as CountryRow | undefined) ?? null
  );
}

/**
 * Reads all dashboard aggregates from one consistent SQLite read transaction.
 */
export function getDashboardSummary(database: DatabaseSync): DashboardSummary {
  database.exec('BEGIN DEFERRED TRANSACTION');
  try {
    const catalog = getCatalogSummary(database);
    const genreRatings = getGenreRatings(database);
    const country = getMostRepresentedCountry(database);

    const summary: DashboardSummary = {
      catalog,
      movies: {
        most_popular: getMostPopularMovie(database),
        top_rated: getTopRatedMovie(database),
      },
      profitability: {
        most: getProfitabilityCandidates(database, 'DESC'),
        least: getProfitabilityCandidates(database, 'ASC'),
      },
      genres: {
        represented_count: getRepresentedGenreCount(database),
        dominant: getDominantGenre(database),
        best_simple_rating: getBestSimpleGenreRating(genreRatings),
        best_weighted_rating: getBestWeightedGenreRating(
          genreRatings,
          catalog.average_rating,
        ),
      },
      countries: {
        most_represented: country,
      },
    };

    database.exec('COMMIT');
    return summary;
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}
