import { useQuery } from '@tanstack/react-query';
import { apiGet } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';

// Generated from the API's OpenAPI document (`npm run api:types`), never written by hand.
type Ready = components['schemas']['HealthReady'];

export function useApiReadiness() {
  return useQuery({
    queryKey: ['system', 'ready'],
    queryFn: ({ signal }) => apiGet<Ready>('/health/ready', signal),
    retry: false,
  });
}
