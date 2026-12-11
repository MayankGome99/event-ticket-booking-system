import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../context/useAuth';
import { Navbar } from './Navbar';

function renderNavbar(overrides: Partial<AuthContextValue> = {}) {
  const value: AuthContextValue = {
    user: null,
    loading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    ...overrides,
  };

  render(
    <MemoryRouter>
      <AuthContext.Provider value={value}>
        <Navbar />
      </AuthContext.Provider>
    </MemoryRouter>
  );

  return value;
}

describe('Navbar', () => {
  it('shows Login and Register links for guests and hides My Bookings and Admin', () => {
    renderNavbar();

    expect(screen.getByRole('link', { name: 'Events' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Login' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Register' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'My Bookings' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
  });

  it('shows My Bookings and user name for a regular USER without Admin link', () => {
    renderNavbar({
      user: {
        id: 1,
        name: 'Mayank',
        email: 'mayank@example.com',
        role: 'USER',
        created_at: '2026-12-01T00:00:00.000Z',
      },
    });

    expect(screen.getByText('Mayank')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My Bookings' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
  });

  it('shows Admin link and ADMIN badge for an ADMIN user and calls logout on click', async () => {
    const user = userEvent.setup();
    const auth = renderNavbar({
      user: {
        id: 2,
        name: 'System Admin',
        email: 'admin@eventbooking.com',
        role: 'ADMIN',
        created_at: '2026-12-01T00:00:00.000Z',
      },
    });

    expect(screen.getByRole('link', { name: 'Admin' })).toBeInTheDocument();
    expect(screen.getByText('ADMIN')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Logout' }));
    expect(auth.logout).toHaveBeenCalledTimes(1);
  });
});
