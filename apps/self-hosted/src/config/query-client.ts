import { QueryClient } from '@tanstack/react-query';

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        // One retry rides out a blip; an unreachable Service is then shown, and polled, promptly.
        retry: 1
      },
      mutations: { retry: false }
    }
  });
