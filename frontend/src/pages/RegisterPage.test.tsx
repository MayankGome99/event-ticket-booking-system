import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../context/useAuth';
import { RegisterPage } from './RegisterPage';

function renderRegisterPage(overrides: Partial<AuthContextValue> = {}) {
  const value: AuthContextValue = {
    user: null,
    loading: false,
    login: vi.fn(),
    register: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn(),
    ...overrides,
  };

  render(
    <MemoryRouter initialEntries={['/register']}>
      <AuthContext.Provider value={value}>
        <Routes>
          <Route path="/" element={<div>Home Page</div>} />
          <Route path="/register" element={<RegisterPage />} />
        </Routes>
      </AuthContext.Provider>
    </MemoryRouter>
  );

  return value;
}

async function fillAndSubmit(password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/full name/i), 'Mayank Gome');
  await user.type(screen.getByLabelText(/email/i), 'mayank@example.com');
  await user.type(screen.getByLabelText(/password/i), password);
  await user.click(screen.getByRole('button', { name: 'Create Account' }));
}

describe('RegisterPage password validation', () => {
  it('rejects passwords shorter than 8 characters', async () => {
    const auth = renderRegisterPage();

    await fillAndSubmit('Ab@1234');

    expect(await screen.findByText(/8 to 20 characters/i)).toBeInTheDocument();
    expect(auth.register).not.toHaveBeenCalled();
  });

  it('rejects passwords longer than 20 characters', async () => {
    const auth = renderRegisterPage();

    await fillAndSubmit('Ab@1234567890123456789');

    expect(await screen.findByText(/8 to 20 characters/i)).toBeInTheDocument();
    expect(auth.register).not.toHaveBeenCalled();
  });

  it('rejects passwords without an uppercase letter', async () => {
    const auth = renderRegisterPage();

    await fillAndSubmit('password@123');

    expect(await screen.findByText(/uppercase/i)).toBeInTheDocument();
    expect(auth.register).not.toHaveBeenCalled();
  });

  it('rejects passwords without a special character', async () => {
    const auth = renderRegisterPage();

    await fillAndSubmit('Password123');

    expect(await screen.findByText(/special character/i)).toBeInTheDocument();
    expect(auth.register).not.toHaveBeenCalled();
  });

  it('submits when password meets all strength rules', async () => {
    const auth = renderRegisterPage();

    await fillAndSubmit('Password@123');

    await waitFor(() => {
      expect(auth.register).toHaveBeenCalledWith(
        'Mayank Gome',
        'mayank@example.com',
        'Password@123'
      );
    });
    expect(await screen.findByText('Home Page')).toBeInTheDocument();
  });
});
