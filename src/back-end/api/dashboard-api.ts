import type { Express, Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { getDashboardSummary } from '../database/dashboard-summary-service';
import { getDatabase } from '../database/schema';

type DatabaseFactory = () => DatabaseSync;

/**
 * Registers the SQLite-backed dashboard summary endpoint.
 */
export function registerDashboardApi(
  app: Express,
  databaseFactory: DatabaseFactory = getDatabase,
): void {
  app.get('/api/dashboard', (_request: Request, response: Response) => {
    let database: DatabaseSync | undefined;

    try {
      database = databaseFactory();
      response.json(getDashboardSummary(database));
    } catch (error) {
      console.error('Error fetching dashboard summary:', error);
      response.status(500).json({ error: 'Failed to fetch dashboard summary' });
    } finally {
      database?.close();
    }
  });
}
