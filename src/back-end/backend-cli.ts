#!/usr/bin/env node
import { Command } from 'commander';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseCountriesCsv } from './database/country-csv.ts';
import {
  deleteUnusedCountries,
  upsertCountries,
} from './database/country-repository.ts';
import { DEFAULT_DATABASE_PATH, getDatabase } from './database/schema.ts';
import {
  cleanUnusedGenres,
  readGenresCsv,
  upsertGenres,
} from './database/genre-repository.ts';

/** Command-line interface for movie database operations. */
const program = new Command().description('CLI for movie database operations');
program.option('--path <path>', 'path to the SQLite database file');

function validatePage(page: number | undefined): void {
  if (page !== undefined && (!Number.isSafeInteger(page) || page < 1)) {
    throw new Error('TMDB page must be a positive integer.');
  }
}

function databasePath(localPath: string | undefined, command: Command): string {
  return localPath ?? command.parent?.opts().path ?? DEFAULT_DATABASE_PATH;
}

program
  .command('update-movies')
  .description('Update movies, genres, and countries from the TMDB API')
  .option('-p, --path <path>', 'path to the SQLite database file')
  .option('--language <language>', 'TMDB response language')
  .option('--page <number>', 'TMDB popular movies page', Number)
  .option('--region <region>', 'TMDB response region')
  .action(
    async (
      options: {
        path?: string;
        language?: string;
        page?: number;
        region?: string;
      },
      command: Command,
    ) => {
      validatePage(options.page);
      const resolvedPath = databasePath(options.path, command);
      const database = getDatabase(resolvedPath);
      try {
        const { updateMoviesFromApi } =
          await import('./database/movies-update-service.ts');
        const result = await updateMoviesFromApi(database, {
          language: options.language,
          page: options.page,
          region: options.region,
        });
        console.log(
          `Updated movies: ${result.movies.created} created, ${result.movies.updated} updated; ${result.genres} genre(s) and ${result.countries} country/countries synchronized in ${resolve(resolvedPath)}`,
        );
      } finally {
        database.close();
      }
    },
  );

program
  .command('create-database')
  .description('Create and initialize the movies database schema')
  .option('-p, --path <path>', 'path to the SQLite database file')
  .action(({ path }: { path?: string }, command: Command) => {
    const resolvedPath = databasePath(path, command);
    const database = getDatabase(resolvedPath);
    database.close();
    console.log(`Database available at ${resolve(resolvedPath)}`);
  });

program
  .command('add-genres')
  .argument('<csv-file>', 'path to the genres CSV file')
  .description('Create and update movie genres from a CSV file')
  .option('-p, --path <path>', 'path to the SQLite database file')
  .action((csvFile: string, options: { path?: string }, command: Command) => {
    const genres = readGenresCsv(csvFile);
    const resolvedPath = databasePath(options.path, command);
    const database = getDatabase(resolvedPath);
    try {
      const genreCount = upsertGenres(database, genres);
      console.log(
        `${genreCount} genre(s) imported in ${resolve(resolvedPath)}`,
      );
    } finally {
      database.close();
    }
  });

program
  .command('clean-genres')
  .description('Remove genres that are not associated with a movie')
  .option('-p, --path <path>', 'path to the SQLite database file')
  .action((options: { path?: string }, command: Command) => {
    const resolvedPath = databasePath(options.path, command);
    const database = getDatabase(resolvedPath);
    try {
      const genreCount = cleanUnusedGenres(database);
      console.log(
        `${genreCount} genre(s) removed from ${resolve(resolvedPath)}`,
      );
    } finally {
      database.close();
    }
  });

program
  .command('add-countries')
  .argument('<csv-file>', 'path to the countries CSV file')
  .description('Create and update production countries from a CSV file')
  .option('-p, --path <path>', 'path to the SQLite database file')
  .action((csvFile: string, options: { path?: string }, command: Command) => {
    const countries = parseCountriesCsv(readFileSync(csvFile, 'utf8'));
    const resolvedPath = databasePath(options.path, command);
    const database = getDatabase(resolvedPath);
    try {
      const countryCount = upsertCountries(database, countries);
      console.log(
        `${countryCount} country/countries imported in ${resolve(resolvedPath)}`,
      );
    } finally {
      database.close();
    }
  });

program
  .command('clean-countries')
  .description('Remove countries that are not associated with a movie')
  .option('-p, --path <path>', 'path to the SQLite database file')
  .action((options: { path?: string }, command: Command) => {
    const resolvedPath = databasePath(options.path, command);
    const database = getDatabase(resolvedPath);
    try {
      const countryCount = deleteUnusedCountries(database);
      console.log(
        `${countryCount} country/countries removed from ${resolve(resolvedPath)}`,
      );
    } finally {
      database.close();
    }
  });

await program.parseAsync();
