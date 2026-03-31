import { describe, it, expect, beforeEach } from 'vitest';
import { useAuthStore } from './auth.store';

describe('useAuthStore', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null, accessToken: null });
  });

  it('starts with null user and null accessToken', () => {
    const state = useAuthStore.getState();
    expect(state.user).toBeNull();
    expect(state.accessToken).toBeNull();
  });

  it('setUser stores the user object', () => {
    const user = { id: 'u1', name: 'Alice', email: 'alice@test.com', role: 'DEVELOPER' };
    useAuthStore.getState().setUser(user);
    expect(useAuthStore.getState().user).toEqual(user);
  });

  it('setAccessToken stores the token', () => {
    useAuthStore.getState().setAccessToken('jwt-token-123');
    expect(useAuthStore.getState().accessToken).toBe('jwt-token-123');
  });

  it('clearAuth resets both user and accessToken to null', () => {
    useAuthStore.getState().setUser({ id: 'u1', name: 'A', email: 'a@t.com', role: 'DEVELOPER' });
    useAuthStore.getState().setAccessToken('token');

    useAuthStore.getState().clearAuth();

    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().accessToken).toBeNull();
  });

  it('setAccessToken to null clears the token (logout scenario)', () => {
    useAuthStore.getState().setAccessToken('some-token');
    useAuthStore.getState().setAccessToken(null);
    expect(useAuthStore.getState().accessToken).toBeNull();
  });

  it('preserves user when updating only the token', () => {
    const user = { id: 'u1', name: 'Bob', email: 'bob@test.com', role: 'PROJECT_LEAD' };
    useAuthStore.getState().setUser(user);
    useAuthStore.getState().setAccessToken('new-token');

    expect(useAuthStore.getState().user).toEqual(user);
    expect(useAuthStore.getState().accessToken).toBe('new-token');
  });
});
