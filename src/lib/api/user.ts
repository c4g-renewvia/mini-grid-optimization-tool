import { apiRequest } from './client';

export interface MapsKeyResponse {
  hasKey: boolean;
  apiKey?: string;
}

export interface UpdatedProfile {
  name: string | null;
  email: string;
}

export const getMapsKey = () =>
  apiRequest<MapsKeyResponse>('/api/users/maps-key', {
    cache: 'no-store',
    fallbackError: 'Please try again.',
  });

export const saveMapsKey = (apiKey: string) =>
  apiRequest<unknown>('/api/users/maps-key', {
    method: 'PUT',
    body: { apiKey },
    fallbackError: 'Could not save API key.',
  });

export const deleteMapsKey = () =>
  apiRequest<unknown>('/api/users/maps-key', {
    method: 'DELETE',
    fallbackError: 'Could not remove API key.',
  });

export const updateProfile = (profile: { name: string; email: string }) =>
  apiRequest<UpdatedProfile>('/api/users', {
    method: 'PUT',
    body: profile,
    fallbackError: 'Failed to update profile',
  });
