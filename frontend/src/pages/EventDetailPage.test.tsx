import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../context/useAuth';
import { EventDetailPage } from './EventDetailPage';

const { mockFetchEventByIdApi, mockCreateBookingApi } = vi.hoisted(() => ({
  mockFetchEventByIdApi: vi.fn(),
  mockCreateBookingApi: vi.fn(),
}));

vi.mock('../api/client', () => ({
  fetchEventByIdApi: mockFetchEventByIdApi,
  createBookingApi: mockCreateBookingApi,
}));

const regularUser = {
  id: 2,
  name: 'Mayank',
  email: 'mayank@example.com',
  role: 'USER' as const,
  created_at: '2026-12-01T00:00:00.000Z',
};

const upcomingEvent = {
  id: 1,
  event_code: 'ROCK-001',
  name: 'Rock Night Live',
  category: 'Concert',
  description: 'Outdoor live concert',
  venue: 'Indore Arena',
  event_date: '2027-06-15T13:00:00.000Z',
  total_seats: 100,
  available_seats: 50,
  price_cents: 50000,
  created_by: 1,
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
};

function renderEventDetail(overrides: Partial<AuthContextValue> = {}) {
  const value: AuthContextValue = {
    user: regularUser,
    loading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    ...overrides,
  };

  return render(
    <MemoryRouter initialEntries={['/events/1']}>
      <AuthContext.Provider value={value}>
        <Routes>
          <Route path="/events/:id" element={<EventDetailPage />} />
        </Routes>
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

describe('EventDetailPage', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('disables booking when the event has already started', async () => {
    mockFetchEventByIdApi.mockResolvedValueOnce({
      event: {
        ...upcomingEvent,
        event_date: '2020-01-01T10:00:00.000Z',
      },
    });

    renderEventDetail();

    expect(await screen.findByText('Rock Night Live')).toBeInTheDocument();
    expect(screen.getByText('EVENT STARTED')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Booking is closed because this event has already started.'
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Confirm Booking' })
    ).not.toBeInTheDocument();
  });

  it('allows booking seats for an upcoming event', async () => {
    const user = userEvent.setup();

    mockFetchEventByIdApi
      .mockResolvedValueOnce({ event: upcomingEvent })
      .mockResolvedValueOnce({
        event: { ...upcomingEvent, available_seats: 48 },
      });

    mockCreateBookingApi.mockResolvedValueOnce({
      booking: {
        id: 10,
        user_id: 2,
        event_id: 1,
        seat_count: 2,
        total_price_cents: 100000,
        status: 'CONFIRMED',
        created_at: '2026-12-12T00:00:00.000Z',
      },
    });

    renderEventDetail();
    await screen.findByText('Rock Night Live');

    const seatInput = screen.getByLabelText('Number of seats');
    fireEvent.change(seatInput, { target: { value: '2' } });
    await user.click(screen.getByRole('button', { name: 'Confirm Booking' }));

    await waitFor(() => {
      expect(mockCreateBookingApi).toHaveBeenCalledWith(1, 2);
    });
  });
});
