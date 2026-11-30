import type { Meta, StoryObj } from 'storybook';
import type { DashboardSummary } from '../../../back-end/types/MoviesTypes';
import DashboardPage from './DashboardPage';

const exampleSummary: DashboardSummary = {
  catalog: {
    movie_count: 42,
    average_rating: 6.78,
    average_duration_minutes: 107,
  },
  movies: {
    most_popular: {
      title: 'Popular example',
      poster_path: null,
      release_date: '2024-05-10',
      popularity: 1036.49,
    },
    top_rated: {
      title: 'Top-rated example',
      poster_path: null,
      release_date: '2023-02-01',
      vote_average: 9.1,
    },
  },
  profitability: {
    most: {
      title: 'Most profitable example',
      release_year: 2022,
      poster_path: null,
      roi_percentage: 69667.36,
    },
    least: {
      title: 'Least profitable example',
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

const meta = {
  title: 'Dashboard/DashboardPage',
  component: DashboardPage,
  tags: ['autodocs'],
} satisfies Meta<typeof DashboardPage>;

export default meta;

type Story = StoryObj<typeof meta>;

export const CompleteDashboard: Story = {
  render: () => (
    <DashboardPage
      loadDashboardSummary={() => Promise.resolve(exampleSummary)}
    />
  ),
};
