export interface ApiUrlStatus {
  url: string;
  isValid: boolean;
  issue: 'missing' | 'localhost' | null;
  message: string | null;
}

export function getApiUrlStatus(): ApiUrlStatus {
  const raw = (process.env.EXPO_PUBLIC_API_URL ?? '').trim();

  if (!raw) {
    return {
      url: '',
      isValid: false,
      issue: 'missing',
      message:
        'EXPO_PUBLIC_API_URL is not set. Create mobile-app/.env with your laptop LAN IP, for example: EXPO_PUBLIC_API_URL=http://192.168.1.10:4000',
    };
  }

  const lower = raw.toLowerCase();
  if (lower.includes('localhost') || lower.includes('127.0.0.1')) {
    return {
      url: raw,
      isValid: false,
      issue: 'localhost',
      message:
        'EXPO_PUBLIC_API_URL uses localhost, which a physical phone cannot reach. Replace it with your laptop Wi-Fi IPv4 address (for example http://192.168.1.10:4000) and restart Expo.',
    };
  }

  return {
    url: raw.replace(/\/+$/, ''),
    isValid: true,
    issue: null,
    message: null,
  };
}
