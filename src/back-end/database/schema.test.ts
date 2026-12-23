import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { initializeSchema, getDatabase } from './schema';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

function createLegacyDatabase(
  databasePath: string,
  options: {
    nullableCollectedAt?: boolean;
    invalidMovieRelation?: boolean;
  } = {},
): void {
  const legacyDatabase = new DatabaseSync(databasePath);
  const collectedAtConstraint = options.nullableCollectedAt ? '' : 'NOT NULL';
  legacyDatabase.exec(`
    PRAGMA foreign_keys = OFF;
    CREATE TABLE movies (
      id INTEGER PRIMARY KEY,
      title TEXT NOT NULL,
      original_title TEXT NOT NULL,
      original_language TEXT NOT NULL,
      overview TEXT NOT NULL,
      release_date TEXT,
      release_year INTEGER GENERATED ALWAYS AS (CAST(strftime('%Y', release_date) AS INTEGER)) STORED,
      popularity REAL,
      vote_average REAL,
      vote_count INTEGER,
      poster_path TEXT,
      backdrop_path TEXT,
      runtime_minutes INTEGER CHECK(runtime_minutes IS NULL OR runtime_minutes > 0),
      budget INTEGER CHECK(budget IS NULL OR budget > 0),
      revenue INTEGER CHECK(revenue IS NULL OR revenue > 0),
      collected_at TEXT ${collectedAtConstraint}
    );
    CREATE INDEX movies_release_year ON movies(release_year);
    CREATE TABLE genres (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
    CREATE TABLE movie_genres (
      movie_id INTEGER NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
      genre_id INTEGER NOT NULL REFERENCES genres(id),
      PRIMARY KEY (movie_id, genre_id)
    );
    CREATE INDEX movie_genres_genre_id ON movie_genres(genre_id);
    CREATE TABLE countries (code TEXT PRIMARY KEY, name TEXT NOT NULL);
    CREATE TABLE production_countries (
      movie_id INTEGER NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
      country_code TEXT NOT NULL REFERENCES countries(code),
      PRIMARY KEY (movie_id, country_code)
    );
    CREATE INDEX production_countries_country_code
      ON production_countries(country_code);
    INSERT INTO movies (
      id, title, original_title, original_language, overview, collected_at
    ) VALUES (
      1, 'Existing movie', 'Existing movie', 'en', '',
      ${options.nullableCollectedAt ? 'NULL' : "'2020-01-01'"}
    );
    INSERT INTO genres VALUES (18, 'Drama');
    INSERT INTO movie_genres VALUES (
      ${options.invalidMovieRelation ? '999' : '1'}, 18
    );
    INSERT INTO countries VALUES ('FR', 'France');
    INSERT INTO production_countries VALUES (1, 'FR');
  `);
  legacyDatabase.close();
}

describe('schema.ts', () => {
  describe('getDatabase', () => {
    it('returns a DatabaseSync instance connected to the specified database', () => {
      const directory = mkdtempSync(join(tmpdir(), 'movies-database-'));
      const databasePath = join(directory, 'nested', 'movies.sqlite');

      const database = getDatabase(databasePath);

      // Verify that the returned object is a DatabaseSync instance
      expect(database).toBeInstanceOf(DatabaseSync);

      // Verify that foreign key constraints are enabled
      expect(database.prepare('PRAGMA foreign_keys').get()).toEqual({
        foreign_keys: 1,
      });

      // Verify that foreign key for movie_genres table is enforced when inserting a non-existent genre ID
      expect(() =>
        database.prepare('INSERT INTO movie_genres VALUES (?, ?)').run(1, 18),
      ).toThrow(/FOREIGN KEY constraint failed/);

      // Verify that foreign key for production_countries table is enforced when inserting a non-existent country code
      expect(() =>
        database
          .prepare('INSERT INTO production_countries VALUES (?, ?)')
          .run(1, 'US'),
      ).toThrow(/FOREIGN KEY constraint failed/);

      database.close();
    });

    it('rolls back schema initialization and rethrows when initialization fails', () => {
      const directory = mkdtempSync(join(tmpdir(), 'movies-database-'));
      const databasePath = join(directory, 'movies.sqlite');
      const existingDatabase = new DatabaseSync(databasePath);

      // Create an existing movies table to simulate a schema initialization failure
      existingDatabase.exec('CREATE TABLE movies (id INTEGER PRIMARY KEY)');
      existingDatabase.close();

      // Attempt to get the database, which should fail due to the missing release_year column
      expect(() => getDatabase(databasePath)).toThrow(
        /no such column: release_year/,
      );

      // Verify that the schema initialization was rolled back and the movies table remains unchanged
      const database = new DatabaseSync(databasePath);
      const tables = database
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
        .all()
        .map((row) => row.name);
      expect(tables).toEqual(['movies']);
      database.close();
    });

    it('recreates the schema and removes existing data when forced', () => {
      const directory = mkdtempSync(join(tmpdir(), 'movies-database-'));
      const databasePath = join(directory, 'movies.sqlite');

      const existingDatabase = getDatabase(databasePath);

      existingDatabase
        .prepare('INSERT INTO genres (id, name) VALUES (?, ?)')
        .run(18, 'Drama');
      existingDatabase.close();

      // Force recreate the schema, which should remove existing data
      const database = getDatabase(databasePath, true);

      expect(database.prepare('SELECT * FROM genres').all()).toEqual([]);
      expect(
        database
          .prepare(
            "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
          )
          .all()
          .map((row) => row.name),
      ).toEqual([
        'countries',
        'genres',
        'movie_genres',
        'movies',
        'production_countries',
      ]);
      database.close();
    });

    it('migrates the revenue constraint and preserves existing movie relations', () => {
      // Arrange: prepare a legacy database where zero revenue was rejected.
      const directory = mkdtempSync(
        join(tmpdir(), 'movies-revenue-migration-'),
      );
      const databasePath = join(directory, 'movies.sqlite');
      createLegacyDatabase(databasePath);

      // Act: open through the standard initializer to apply the migration.
      const database = getDatabase(databasePath);

      // Assert: movie data and foreign-key relationships survive, and zero can now be stored.
      expect(database.prepare('SELECT title FROM movies').get()).toEqual({
        title: 'Existing movie',
      });
      expect(database.prepare('SELECT * FROM movie_genres').all()).toEqual([
        { movie_id: 1, genre_id: 18 },
      ]);
      expect(
        database.prepare('SELECT * FROM production_countries').all(),
      ).toEqual([{ movie_id: 1, country_code: 'FR' }]);
      expect(
        database
          .prepare(
            `INSERT INTO movies (
              id, title, original_title, original_language, overview,
              budget, revenue, collected_at
            ) VALUES (2, 'No revenue', 'No revenue', 'en', '', 100, 0, '2026-01-01')`,
          )
          .run(),
      ).toBeTruthy();
      expect(database.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
      database.close();
    });

    it('rolls back the migration when a legacy row violates the current schema', () => {
      // Arrange: make a legacy row fail the new non-null collected_at constraint.
      const directory = mkdtempSync(join(tmpdir(), 'movies-revenue-rollback-'));
      const databasePath = join(directory, 'movies.sqlite');
      createLegacyDatabase(databasePath, { nullableCollectedAt: true });

      // Act and assert: migration errors are surfaced and the legacy table is restored.
      expect(() => getDatabase(databasePath)).toThrow(
        /NOT NULL constraint failed: movies_new.collected_at/,
      );
      const database = new DatabaseSync(databasePath);
      expect(
        database.prepare('SELECT title, collected_at FROM movies').get(),
      ).toEqual({
        title: 'Existing movie',
        collected_at: null,
      });
      expect(
        (
          database
            .prepare(
              "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'movies'",
            )
            .get() as { sql: string }
        ).sql,
      ).toContain('revenue > 0');
      database.close();
    });

    it('reports foreign key violations found after migration', () => {
      // Arrange: store a relationship that did not satisfy foreign keys in the old database.
      const directory = mkdtempSync(
        join(tmpdir(), 'movies-revenue-foreign-key-'),
      );
      const databasePath = join(directory, 'movies.sqlite');
      createLegacyDatabase(databasePath, { invalidMovieRelation: true });

      // Act and assert
      expect(() => getDatabase(databasePath)).toThrow(
        'Database migration caused foreign key violations',
      );
      const database = new DatabaseSync(databasePath);
      expect(database.prepare('PRAGMA foreign_key_check').all()).not.toEqual(
        [],
      );
      database.close();
    });
  });

  describe('initializeSchema', () => {
    it('creates every table, index and optional movie column in the initial schema', () => {
      const database = new DatabaseSync(':memory:');
      try {
        // Initialize the database schema
        initializeSchema(database);

        // Verify that all expected tables are created
        const tables = database
          .prepare(
            "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
          )
          .all()
          .map((row) => row.name);
        expect(tables).toEqual([
          'countries',
          'genres',
          'movie_genres',
          'movies',
          'production_countries',
        ]);

        // Verify that all expected indexes are created
        const indexes = database
          .prepare("SELECT name FROM sqlite_master WHERE type = 'index'")
          .all()
          .map((row) => row.name);
        expect(indexes).toEqual(
          expect.arrayContaining([
            'movies_release_year',
            'movie_genres_genre_id',
          ]),
        );
      } finally {
        database.close();
      }
    });
  });
});
