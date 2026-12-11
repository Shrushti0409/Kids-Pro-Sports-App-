const test = require('node:test');
const assert = require('node:assert/strict');
const { buildApiUrl, resolveApiConfig } = require('../src/services/apiConfigResolver');

test('uses the current Expo host and canonical API port for physical Android', () => {
  assert.deepEqual(resolveApiConfig({
    platform: 'android',
    isDevice: true,
    expoHostUri: '192.168.1.10:8080',
    isDev: true,
  }), {
    baseUrl: 'http://192.168.1.10:8000',
    source: 'expo-lan',
    error: '',
  });
});

test('uses Android emulator host mapping', () => {
  assert.equal(resolveApiConfig({
    platform: 'android',
    isDevice: false,
    isDev: true,
  }).baseUrl, 'http://10.0.2.2:8000');
});

test('uses localhost on web and iOS simulator', () => {
  assert.equal(resolveApiConfig({ platform: 'web', isDev: true }).baseUrl, 'http://localhost:8000');
  assert.equal(resolveApiConfig({ platform: 'ios', isDevice: false, isDev: true }).baseUrl, 'http://localhost:8000');
});

test('normalizes an override that includes the API prefix', () => {
  assert.equal(resolveApiConfig({
    configuredApiBaseUrl: 'http://192.168.1.10:8000/api/v1/',
    platform: 'android',
    isDevice: true,
  }).baseUrl, 'http://192.168.1.10:8000');
  assert.equal(
    buildApiUrl('http://192.168.1.10:8000', '/api/v1/api/v1/portal/coach/dashboard'),
    'http://192.168.1.10:8000/api/v1/portal/coach/dashboard',
  );
});

test('rejects invalid URLs, noncanonical dev ports, and localhost on physical Android', () => {
  assert.match(resolveApiConfig({ configuredApiBaseUrl: 'not-a-url' }).error, /Invalid EXPO_PUBLIC_API_BASE_URL/);
  assert.match(resolveApiConfig({ configuredApiBaseUrl: 'http://192.168.1.10:8001' }).error, /port 8000/);
  assert.match(resolveApiConfig({
    configuredApiBaseUrl: 'http://localhost:8000',
    platform: 'android',
    isDevice: true,
  }).error, /physical Android device cannot use localhost/);
});

test('reports missing physical and production host configuration', () => {
  assert.match(resolveApiConfig({ platform: 'android', isDevice: true, isDev: true }).error, /Expo did not provide/);
  assert.match(resolveApiConfig({ platform: 'android', isDevice: true, isDev: false }).error, /Set EXPO_PUBLIC_API_BASE_URL/);
  assert.match(resolveApiConfig({ platform: 'web', isDev: false }).error, /Set EXPO_PUBLIC_API_BASE_URL/);
  assert.match(resolveApiConfig({ platform: 'android', isDevice: false, isDev: false }).error, /Set EXPO_PUBLIC_API_BASE_URL/);
});
