import { apiRequest } from './client';

export const getVapidPublicKey = () =>
  apiRequest<{ publicKey: string }>('/api/notifications/subscribe', {
    fallbackError: 'Failed to load notification settings',
  });

export const subscribeToPush = (subscription: PushSubscription) =>
  apiRequest<unknown>('/api/notifications/subscribe', {
    method: 'POST',
    body: { subscription },
    fallbackError: 'Failed to subscribe to notifications',
  });

export const unsubscribeFromPush = () =>
  apiRequest<unknown>('/api/notifications/subscribe', {
    method: 'DELETE',
    fallbackError: 'Failed to unsubscribe from notifications',
  });
