const API_PORT = '8000';
const API_PREFIX = '/api/v1';

function isLoopbackHost(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  return host === 'localhost'
    || host === '::1'
    || host === '0.0.0.0'
    || /^127\./.test(host);
}

function normalizeBaseUrl(value, { isDevice, platform }) {
  const parsed = new URL(value.trim());
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Use an http:// or https:// API address.');
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error('The API address must not contain credentials, a query, or a fragment.');
  }
  const path = parsed.pathname.replace(/\/+$/, '');
  if (path && path !== API_PREFIX) {
    throw new Error(`Use the API origin, optionally followed by ${API_PREFIX}.`);
  }
  if (parsed.protocol === 'http:') {
    if (!parsed.port) parsed.port = API_PORT;
    if (parsed.port !== API_PORT) {
      throw new Error(`Development API addresses must use port ${API_PORT}.`);
    }
  }
  if (platform !== 'web' && isDevice && isLoopbackHost(parsed.hostname)) {
    throw new Error('A physical Android device cannot use localhost. Use the computer LAN IP or Expo LAN host.');
  }
  if (isLoopbackHost(parsed.hostname) && parsed.hostname === '0.0.0.0') {
    throw new Error('0.0.0.0 is a server bind address, not a client API address.');
  }
  return parsed.origin;
}

function hostFromExpoUri(expoHostUri) {
  if (!expoHostUri) return '';
  const uri = String(expoHostUri).includes('://')
    ? String(expoHostUri)
    : `http://${expoHostUri}`;
  return new URL(uri).hostname;
}

function resolveApiConfig({
  configuredApiBaseUrl = '',
  platform = 'android',
  isDevice = true,
  expoHostUri = '',
  isDev = false,
} = {}) {
  if (configuredApiBaseUrl.trim()) {
    try {
      return {
        baseUrl: normalizeBaseUrl(configuredApiBaseUrl, { isDevice, platform }),
        source: 'environment',
        error: '',
      };
    } catch (error) {
      return { baseUrl: '', source: 'environment', error: `Invalid EXPO_PUBLIC_API_BASE_URL: ${error.message}` };
    }
  }

  if (isDev && platform === 'web') {
    return { baseUrl: `http://localhost:${API_PORT}`, source: 'web-localhost', error: '' };
  }
  if (isDev && platform === 'android' && !isDevice) {
    return { baseUrl: `http://10.0.2.2:${API_PORT}`, source: 'android-emulator', error: '' };
  }
  if (isDev && platform === 'ios' && !isDevice) {
    return { baseUrl: `http://localhost:${API_PORT}`, source: 'ios-simulator', error: '' };
  }
  if (!isDev) {
    return {
      baseUrl: '',
      source: 'unconfigured',
      error: 'Set EXPO_PUBLIC_API_BASE_URL to the canonical Laravel API origin for this build.',
    };
  }

  try {
    const host = hostFromExpoUri(expoHostUri);
    if (!host) throw new Error('Expo did not provide a development host.');
    if (platform !== 'web' && isDevice && isLoopbackHost(host)) {
      throw new Error('Expo supplied a loopback host for a physical Android device. Restart Expo with --lan or set EXPO_PUBLIC_API_BASE_URL to the computer LAN address.');
    }
    return { baseUrl: `http://${host}:${API_PORT}`, source: 'expo-lan', error: '' };
  } catch (error) {
    return { baseUrl: '', source: 'expo-lan', error: `Cannot resolve the academy API host: ${error.message}` };
  }
}

function buildApiUrl(baseUrl, path) {
  if (!baseUrl) throw new Error('API base URL is not configured.');
  const base = new URL(baseUrl);
  const resolved = new URL(path, `${base.origin}/`);
  if (resolved.origin !== base.origin) throw new Error('API request paths must stay on the configured API host.');
  const normalizedPath = resolved.pathname.replace(/^(?:\/api\/v1)+(?=\/|$)/, API_PREFIX);
  const apiPath = normalizedPath === API_PREFIX || normalizedPath.startsWith(`${API_PREFIX}/`)
    ? normalizedPath
    : `${API_PREFIX}${normalizedPath.startsWith('/') ? normalizedPath : `/${normalizedPath}`}`;
  return `${base.origin}${apiPath}${resolved.search}`;
}

module.exports = {
  buildApiUrl,
  resolveApiConfig,
};
