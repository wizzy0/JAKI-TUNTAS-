import { ReactNode } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

export function GoogleMapsProvider({ children }: { children: ReactNode }) {
  if (!MAPS_API_KEY) {
    return <>{children}</>;
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      language="id"
      region="ID"
      libraries={['marker']}
    >
      {children}
    </APIProvider>
  );
}

export function hasGoogleMapsApiKey(): boolean {
  return Boolean(MAPS_API_KEY);
}
