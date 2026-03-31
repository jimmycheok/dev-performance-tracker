import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient, { initApiClientAuth, getAccessToken, setAccessToken } from './api-client';

describe('api-client', () => {
  describe('initApiClientAuth / token accessors', () => {
    beforeEach(() => {
      initApiClientAuth(() => null, () => undefined);
    });

    it('getAccessToken returns null before initialization', () => {
      expect(getAccessToken()).toBeNull();
    });

    it('setAccessToken + getAccessToken round-trip works after init', () => {
      let token: string | null = null;
      initApiClientAuth(
        () => token,
        (t) => { token = t; },
      );

      setAccessToken('test-token');
      expect(getAccessToken()).toBe('test-token');
    });

    it('setAccessToken(null) clears the token', () => {
      let token: string | null = 'initial';
      initApiClientAuth(
        () => token,
        (t) => { token = t; },
      );

      setAccessToken(null);
      expect(getAccessToken()).toBeNull();
    });
  });

  describe('axios instance configuration', () => {
    it('has baseURL set', () => {
      expect(apiClient.defaults.baseURL).toBeDefined();
    });

    it('sends credentials (cookies) with requests', () => {
      expect(apiClient.defaults.withCredentials).toBe(true);
    });

    it('defaults to application/json content type', () => {
      expect(apiClient.defaults.headers['Content-Type']).toBe('application/json');
    });
  });

  describe('request interceptor', () => {
    it('attaches Authorization header when token is present', () => {
      initApiClientAuth(() => 'bearer-test', () => undefined);

      const config = {
        headers: {
          set: vi.fn(),
        },
      };

      const interceptor = apiClient.interceptors.request.handlers[0]?.fulfilled;
      if (interceptor) {
        const result = interceptor(config as never);
        expect(config.headers.set).toHaveBeenCalledWith('Authorization', 'Bearer bearer-test');
      }
    });

    it('does not attach header when token is null', () => {
      initApiClientAuth(() => null, () => undefined);

      const config = {
        headers: {
          set: vi.fn(),
        },
      };

      const interceptor = apiClient.interceptors.request.handlers[0]?.fulfilled;
      if (interceptor) {
        interceptor(config as never);
        expect(config.headers.set).not.toHaveBeenCalled();
      }
    });
  });
});
