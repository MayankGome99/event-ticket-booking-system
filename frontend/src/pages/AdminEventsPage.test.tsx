import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../context/useAuth';
import { AdminEventsPage } from './AdminEventsPage';

const {
  mockFetchEventsApi,
  mockCreateEventApi,
  mockUpdateEventApi,
  mockAddEventSeatsApi,
  mockDeleteEventApi,
} = vi.hoisted(() => ({
  mockFetchEventsApi: vi.fn(),
  mockCreateEventApi: vi.fn(),
  mockUpdateEventApi: vi.fn(),
  mockAddEventSeatsApi: vi.fn(),
  mockDeleteEventApi: vi.fn(),
}));

vi.mock('../api/client', () => ({
  fetchEventsApi: mockFetchEventsApi,
  createEventApi: mockCreateEventApi,
  updateEventApi: mockUpdateEventApi,
  addEventSeatsApi: mockAddEventSeatsApi,
  deleteEventApi: mockDeleteEventApi,
}));

const adminUser = {
  id: 1,
  name: 'System Admin',
  email: 'admin@eventbooking.com',
  role: 'ADMIN' as const,
  created_at: '2026-12-01T00:00:00.000Z',
};

const regularUser = {
  id: 2,
  name: 'Mayank',
  email: 'mayank@example.com',
  role: 'USER' as const,
  created_at: '2026-12-01T00:00:00.000Z',
};

const sampleEvent = {
  id: 1,
  event_code: 'ROCK-001',
  name: 'Rock Night Live',
  category: 'Concert',
  description: 'Outdoor live concert',
  venue: 'Indore Arena',
  event_date: '2027-06-15T13:00:00.000Z',
  total_seats: 100,
  available_seats: 80,
  price_cents: 50000,
  created_by: 1,
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
};

function renderAdminPage(overrides: Partial<AuthContextValue> = {}) {
  const value: AuthContextValue = {
    user: adminUser,
    loading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    ...overrides,
  };

  return render(
    <MemoryRouter initialEntries={['/admin']}>
      <AuthContext.Provider value={value}>
        <Routes>
          <Route path="/" element={<div>Home Page</div>} />
          <Route path="/login" element={<div>Login Page</div>} />
          <Route path="/admin" element={<AdminEventsPage />} />
        </Routes>
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

describe('AdminEventsPage', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('redirects unauthenticated guests to /login', () => {
    renderAdminPage({ user: null });

    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('redirects regular USER accounts to /', () => {
    renderAdminPage({ user: regularUser });

    expect(screen.getByText('Home Page')).toBeInTheDocument();
  });

  it('loads and displays existing events for an ADMIN', async () => {
    mockFetchEventsApi.mockResolvedValueOnce({ events: [sampleEvent] });

    renderAdminPage();

    expect(await screen.findByText('Rock Night Live')).toBeInTheDocument();
    expect(screen.getByText(/ROCK-001/)).toBeInTheDocument();
    expect(screen.getByText(/Concert/)).toBeInTheDocument();
    expect(screen.getByText(/Indore Arena/)).toBeInTheDocument();
    expect(screen.getByText(/80 \/ 100/)).toBeInTheDocument();
  });

  it('creates a new event and adds it to the list', async () => {
    const user = userEvent.setup();
    const localDateInput = '2027-07-20T19:00';
    const expectedIso = new Date(localDateInput).toISOString();

    mockFetchEventsApi.mockResolvedValueOnce({ events: [] });
    mockCreateEventApi.mockResolvedValueOnce({
      event: {
        ...sampleEvent,
        id: 2,
        event_code: 'INDIE-02',
        name: 'Indie Music Fest',
        category: 'Festival',
        description: 'Live bands all evening',
        venue: 'Bhopal Grounds',
        event_date: expectedIso,
        total_seats: 200,
        available_seats: 200,
        price_cents: 75000,
      },
    });

    renderAdminPage();
    await screen.findByRole('button', { name: 'Create Event' });

    await user.type(screen.getByLabelText('Event Code'), 'INDIE-02');
    await user.type(screen.getByLabelText('Name'), 'Indie Music Fest');
    await user.type(screen.getByLabelText('Category'), 'Festival');
    await user.type(screen.getByLabelText('Description'), 'Live bands all evening');
    await user.type(screen.getByLabelText('Venue'), 'Bhopal Grounds');
    fireEvent.change(screen.getByLabelText('Date & Time'), {
      target: { value: localDateInput },
    });
    await user.clear(screen.getByLabelText('Total Seats'));
    await user.type(screen.getByLabelText('Total Seats'), '200');
    await user.clear(screen.getByLabelText('Price (INR)'));
    await user.type(screen.getByLabelText('Price (INR)'), '750');

    await user.click(screen.getByRole('button', { name: 'Create Event' }));

    await waitFor(() => {
      expect(mockCreateEventApi).toHaveBeenCalledWith({
        event_code: 'INDIE-02',
        name: 'Indie Music Fest',
        category: 'Festival',
        description: 'Live bands all evening',
        venue: 'Bhopal Grounds',
        event_date: expectedIso,
        total_seats: 200,
        price_cents: 75000,
      });
    });

    expect(await screen.findByText('Indie Music Fest')).toBeInTheDocument();
  });

  it('loads an event into the form on Edit and saves updates', async () => {
    const user = userEvent.setup();

    mockFetchEventsApi.mockResolvedValueOnce({ events: [sampleEvent] });
    mockUpdateEventApi.mockResolvedValueOnce({
      event: {
        ...sampleEvent,
        name: 'Rock Night VIP',
      },
    });

    renderAdminPage();
    await screen.findByText('Rock Night Live');

    await user.click(screen.getByRole('button', { name: 'Edit' }));

    expect(screen.getByLabelText('Event Code')).toHaveValue('ROCK-001');
    expect(screen.getByLabelText('Category')).toHaveValue('Concert');

    const nameInput = screen.getByLabelText('Name');
    expect(nameInput).toHaveValue('Rock Night Live');

    await user.clear(nameInput);
    await user.type(nameInput, 'Rock Night VIP');
    await user.click(screen.getByRole('button', { name: 'Update Event' }));

    await waitFor(() => {
      expect(mockUpdateEventApi).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          event_code: 'ROCK-001',
          name: 'Rock Night VIP',
          category: 'Concert',
          venue: 'Indore Arena',
          total_seats: 100,
          price_cents: 50000,
        })
      );
    });

    expect(await screen.findByText('Rock Night VIP')).toBeInTheDocument();
  });

  it('adds extra seats to an existing event', async () => {
    const user = userEvent.setup();

    mockFetchEventsApi.mockResolvedValueOnce({ events: [sampleEvent] });
    mockAddEventSeatsApi.mockResolvedValueOnce({
      event: {
        ...sampleEvent,
        total_seats: 120,
        available_seats: 100,
      },
    });

    renderAdminPage();
    await screen.findByText('Rock Night Live');

    const seatsInput = screen.getByLabelText('Seats to add for Rock Night Live');
    await user.clear(seatsInput);
    await user.type(seatsInput, '20');
    await user.click(screen.getByRole('button', { name: 'Add Seats' }));

    await waitFor(() => {
      expect(mockAddEventSeatsApi).toHaveBeenCalledWith(1, 20);
    });

    expect(await screen.findByText(/100 \/ 120 seats/)).toBeInTheDocument();
  });

  it('requires confirmation before deleting and displays an error if deletion is rejected', async () => {
    const user = userEvent.setup();
    const secondEvent = {
      ...sampleEvent,
      id: 2,
      event_code: 'CMDY-02',
      name: 'Comedy Show',
    };

    mockFetchEventsApi.mockResolvedValueOnce({
      events: [sampleEvent, secondEvent],
    });
    mockDeleteEventApi
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(
        new Error('Cannot delete an event that has existing bookings')
      );

    renderAdminPage();
    await screen.findByText('Rock Night Live');

    const deleteButtons = screen.getAllByRole('button', { name: 'Delete' });
    await user.click(deleteButtons[0]);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(mockDeleteEventApi).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Confirm Delete' }));

    await waitFor(() => {
      expect(mockDeleteEventApi).toHaveBeenCalledWith(1);
    });
    expect(screen.queryByText('Rock Night Live')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Confirm Delete' }));

    expect(
      await screen.findByText('Cannot delete an event that has existing bookings')
    ).toBeInTheDocument();
    expect(screen.getByText('Comedy Show')).toBeInTheDocument();
  });
});
