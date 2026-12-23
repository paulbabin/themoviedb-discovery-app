import type { Express, Request, RequestHandler, Response } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { initializeSchema } from '../database/schema';
import { registerDashboardApi } from './dashboard-api';

type RouteHandler = (
  request: Request,
  response: Response,
  next: (error?: unknown) => void,
) => void;

const handlers = new Map<string, RequestHandler>();
const app = {
  get: (path: string, handler: RequestHandler) => handlers.set(path, handler),
} as unknown as Express;

function getHandler(path: string): RouteHandler {
  const handler = handlers.get(path);
  if (!handler) throw new Error(`No handler registered for ${path}`);
  return handler as RouteHandler;
}

function createResponse() {
  const response = { json: vi.fn(), status: vi.fn() };
  response.status.mockReturnValue(response);
  return response as unknown as Response & {
    json: ReturnType<typeof vi.fn>;
    status: ReturnType<typeof vi.fn>;
  };
}

describe('dashboard API', () => {
  afterEach(() => {
    handlers.clear();
    vi.restoreAllMocks();
  });

  it('returns SQLite dashboard aggregates and closes the database', () => {
    // Arrange: register the route with an injected in-memory SQLite database.
    const database = new DatabaseSync(':memory:');
    initializeSchema(database);
    const closeSpy = vi.spyOn(database, 'close');
    registerDashboardApi(app, () => database);
    const response = createResponse();

    // Act
    getHandler('/api/dashboard')({} as Request, response, vi.fn());

    // Assert
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        catalog: {
          movie_count: 0,
          average_rating: null,
          average_duration_minutes: null,
        },
      }),
    );
    expect(closeSpy).toHaveBeenCalledOnce();
  });

  it('returns an explicit server error when SQLite cannot be read', () => {
    // Arrange: simulate a database initialization failure.
    registerDashboardApi(app, () => {
      throw new Error('Database unavailable');
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = createResponse();

    // Act
    getHandler('/api/dashboard')({} as Request, response, vi.fn());

    // Assert
    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith({
      error: 'Failed to fetch dashboard summary',
    });
  });
});
