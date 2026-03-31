import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoginPage from './page';

const mockReplace = vi.fn();
const mockToast = vi.fn();
const mockSetAccessToken = vi.fn();
const mockSetUser = vi.fn();
const mockPost = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

vi.mock('@/store/auth.store', () => ({
  useAuthStore: () => ({
    setAccessToken: mockSetAccessToken,
    setUser: mockSetUser,
  }),
}));

vi.mock('@/lib/api-client', () => ({
  default: {
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

describe('LoginPage', () => {
  const user = userEvent.setup();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the login form with email and password fields', () => {
    render(<LoginPage />);

    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });

  it('renders a forgot password link', () => {
    render(<LoginPage />);
    expect(screen.getByText(/forgot password/i)).toBeInTheDocument();
  });

  it('does not submit when fields are empty', async () => {
    render(<LoginPage />);

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(mockPost).not.toHaveBeenCalled();
    });
  });

  it('calls login API and redirects on success', async () => {
    mockPost.mockResolvedValueOnce({
      data: {
        data: {
          accessToken: 'test-token',
          user: { id: 'u1', name: 'Test', email: 'test@test.com', role: 'DEVELOPER' },
        },
      },
    });

    render(<LoginPage />);

    await user.type(screen.getByLabelText(/email/i), 'test@test.com');
    await user.type(screen.getByLabelText(/password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith('/api/v1/auth/login', {
        email: 'test@test.com',
        password: 'password123',
      });
    });

    await waitFor(() => {
      expect(mockSetAccessToken).toHaveBeenCalledWith('test-token');
      expect(mockSetUser).toHaveBeenCalledWith({
        id: 'u1',
        name: 'Test',
        email: 'test@test.com',
        role: 'DEVELOPER',
      });
      expect(mockReplace).toHaveBeenCalledWith('/projects');
    });
  });

  it('shows error toast on failed login', async () => {
    mockPost.mockRejectedValueOnce(new Error('401'));

    render(<LoginPage />);

    await user.type(screen.getByLabelText(/email/i), 'test@test.com');
    await user.type(screen.getByLabelText(/password/i), 'wrongpass');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Login failed',
          variant: 'destructive',
        }),
      );
    });
  });
});
