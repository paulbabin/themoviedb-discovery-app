import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { initializeSchema } from './schema';
import { getDashboardSummary } from './dashboard-summary-service';

function createDatabase(): DatabaseSync {
  const database = new DatabaseSync(':memory:');
  database.exec('PRAGMA foreign_keys = ON');
  initializeSchema(database);
  return database;
}

function insertMovie(
  database: DatabaseSync,
  movie: {
    id: number;
    title: string;
    releaseDate: string | null;
    popularity: number | null;
    voteAverage: number | null;
    voteCount: number | null;
    runtime: number | null;
    budget: number | null;
    revenue: number | null;
    posterPath: string | null;
  },
): void {
  database
    .prepare(`
      INSERT INTO movies (
        id, title, original_title, original_language, overview,
        release_date, popularity, vote_average, vote_count, poster_path,
        runtime_minutes, budget, revenue, collected_at
      ) VALUES (?, ?, ?, 'en', '', ?, ?, ?, ?, ?, ?, ?, ?, '2026-01-01')
    `)
    .run(
      movie.id,
      movie.title,
      movie.title,
      movie.releaseDate,
      movie.popularity,
      movie.voteAverage,
      movie.voteCount,
      movie.posterPath,
      movie.runtime,
      movie.budget,
      movie.revenue,
    );
}

describe('getDashboardSummary', () => {
  it('calculates the dashboard metrics from movie and association records', () => {
    // Arrange: create related films with varied ratings, budgets, genres, and countries.
    const database = createDatabase();
    insertMovie(database, {
      id: 1,
      title: 'First Movie',
      releaseDate: '2020-05-10',
      popularity: 100,
      voteAverage: 8,
      voteCount: 100,
      runtime: 120,
      budget: 100,
      revenue: 200,
      posterPath: '/first.jpg',
    });
    insertMovie(database, {
      id: 2,
      title: 'Second Movie',
      releaseDate: '2021-06-11',
      popularity: 80,
      voteAverage: 6,
      voteCount: 50,
      runtime: 90,
      budget: 1000,
      revenue: 500,
      posterPath: '/second.jpg',
    });
    insertMovie(database, {
      id: 3,
      title: 'Unrated Movie',
      releaseDate: null,
      popularity: null,
      voteAverage: 0,
      voteCount: 0,
      runtime: null,
      budget: null,
      revenue: null,
      posterPath: null,
    });
    database
      .prepare('INSERT INTO genres (id, name) VALUES (?, ?), (?, ?), (?, ?)')
      .run(18, 'Drama', 16, 'Animation', 27, 'Documentary');
    database
      .prepare(
        'INSERT INTO movie_genres (movie_id, genre_id) VALUES (?, ?), (?, ?), (?, ?), (?, ?)',
      )
      .run(1, 18, 1, 16, 2, 18, 3, 27);
    database
      .prepare('INSERT INTO countries (code, name) VALUES (?, ?), (?, ?)')
      .run('US', 'United States', 'FR', 'France');
    database
      .prepare(
        'INSERT INTO production_countries (movie_id, country_code) VALUES (?, ?), (?, ?), (?, ?)',
      )
      .run(1, 'US', 2, 'US', 2, 'FR');

    // Act
    const summary = getDashboardSummary(database);

    // Assert: only valid source values and distinct movie associations contribute.
    expect(summary).toEqual({
      catalog: {
        movie_count: 3,
        average_rating: 7,
        average_duration_minutes: 105,
      },
      movies: {
        most_popular: {
          title: 'First Movie',
          poster_path: '/first.jpg',
          release_date: '2020-05-10',
          popularity: 100,
        },
        top_rated: {
          title: 'First Movie',
          poster_path: '/first.jpg',
          release_date: '2020-05-10',
          vote_average: 8,
        },
      },
      profitability: {
        most: {
          title: 'First Movie',
          release_year: 2020,
          poster_path: '/first.jpg',
          roi_percentage: 100,
        },
        least: {
          title: 'Second Movie',
          release_year: 2021,
          poster_path: '/second.jpg',
          roi_percentage: -50,
        },
      },
      genres: {
        represented_count: 3,
        dominant: { genre_name: 'Drama', movie_count: 2 },
        best_simple_rating: {
          genre_name: 'Animation',
          average_simple_rating: 8,
        },
        best_weighted_rating: {
          genre_name: 'Animation',
          average_weighted_rating: 7 + 1 / 51,
        },
      },
      countries: {
        most_represented: {
          code: 'US',
          name: 'United States',
          movie_count: 2,
        },
      },
    });
    database.close();
  });

  it('returns empty aggregates instead of unknown values as zero', () => {
    // Arrange: initialize a valid but empty catalogue.
    const database = createDatabase();

    // Act
    const summary = getDashboardSummary(database);

    // Assert
    expect(summary).toEqual({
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
    });
    database.close();
  });

  it('rolls back the read transaction and rethrows SQLite errors', () => {
    // Arrange: omit the required tables so the first aggregate query fails.
    const database = new DatabaseSync(':memory:');

    // Act and assert: the service propagates the query error after rollback.
    expect(() => getDashboardSummary(database)).toThrow(
      /no such table: movies/,
    );
    expect(() => database.exec('BEGIN TRANSACTION')).not.toThrow();
    database.exec('ROLLBACK');
    database.close();
  });

  it('returns no genre ratings when validly rated movies have no genre links', () => {
    // Arrange: make the catalogue average available with no associated genres.
    const database = createDatabase();
    insertMovie(database, {
      id: 1,
      title: 'Uncategorized movie',
      releaseDate: '2024-01-01',
      popularity: 1,
      voteAverage: 6,
      voteCount: 1,
      runtime: null,
      budget: null,
      revenue: null,
      posterPath: null,
    });

    // Act
    const summary = getDashboardSummary(database);

    // Assert
    expect(summary.catalog.average_rating).toBe(6);
    expect(summary.genres.best_simple_rating).toBeNull();
    expect(summary.genres.best_weighted_rating).toBeNull();
    database.close();
  });

  it('excludes genres without a known name from genre rankings', () => {
    // Arrange: associate a validly rated movie with a genre whose name is blank.
    const database = createDatabase();
    insertMovie(database, {
      id: 1,
      title: 'Unnamed genre movie',
      releaseDate: '2024-01-01',
      popularity: 1,
      voteAverage: 6,
      voteCount: 1,
      runtime: null,
      budget: null,
      revenue: null,
      posterPath: null,
    });
    database.prepare('INSERT INTO genres VALUES (?, ?)').run(1, '   ');
    database.prepare('INSERT INTO movie_genres VALUES (?, ?)').run(1, 1);

    // Act
    const summary = getDashboardSummary(database);

    // Assert
    expect(summary.genres.represented_count).toBe(1);
    expect(summary.genres.dominant).toBeNull();
    expect(summary.genres.best_simple_rating).toBeNull();
    expect(summary.genres.best_weighted_rating).toBeNull();
    database.close();
  });

  it('selects the highest weighted genre even when another genre has the best simple average', () => {
    // Arrange: use many lower-rated films outside two genres to lower the catalogue baseline.
    const database = createDatabase();
    database
      .prepare('INSERT INTO genres (id, name) VALUES (1, ?), (2, ?)')
      .run('Simple winner', 'Weighted winner');
    const genreLink = database.prepare(
      'INSERT INTO movie_genres (movie_id, genre_id) VALUES (?, ?)',
    );

    insertMovie(database, {
      id: 1,
      title: 'Simple winner',
      releaseDate: '2024-01-01',
      popularity: 1,
      voteAverage: 10,
      voteCount: 1,
      runtime: null,
      budget: null,
      revenue: null,
      posterPath: null,
    });
    genreLink.run(1, 1);

    for (let id = 2; id <= 6; id += 1) {
      insertMovie(database, {
        id,
        title: `Weighted winner ${id}`,
        releaseDate: '2024-01-01',
        popularity: 1,
        voteAverage: 9,
        voteCount: 1,
        runtime: null,
        budget: null,
        revenue: null,
        posterPath: null,
      });
      genreLink.run(id, 2);
    }

    for (let id = 7; id <= 16; id += 1) {
      insertMovie(database, {
        id,
        title: `Lower-rated movie ${id}`,
        releaseDate: '2024-01-01',
        popularity: 1,
        voteAverage: 2,
        voteCount: 1,
        runtime: null,
        budget: null,
        revenue: null,
        posterPath: null,
      });
    }

    // Act
    const summary = getDashboardSummary(database);

    // Assert: simple ranking and weighted ranking are both calculated distinctly.
    expect(summary.genres.best_simple_rating?.genre_name).toBe('Simple winner');
    expect(summary.genres.best_weighted_rating?.genre_name).toBe(
      'Weighted winner',
    );
    database.close();
  });
});
