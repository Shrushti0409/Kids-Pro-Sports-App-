import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { buildApiUrl, resolveApiConfig } from './apiConfigResolver';

const configuredApiMode = process.env.EXPO_PUBLIC_API_MODE || 'web';
const apiModeError = configuredApiMode === 'web'
  ? ''
  : 'This app must use EXPO_PUBLIC_API_MODE=web to connect to the canonical website backend.';
const apiResolution = resolveApiConfig({
  configuredApiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL || '',
  platform: Platform.OS,
  isDevice: Device.isDevice,
  expoHostUri: Constants.expoConfig?.hostUri,
  isDev: __DEV__,
});
const API_BASE_URL = apiModeError ? '' : apiResolution.baseUrl;
const API_MODE = 'web';
const API_CONFIGURATION_ERROR = apiModeError || apiResolution.error;
const TOKEN_KEY = 'kpsa-session-token';
const USER_KEY = 'kpsa-session-user';
const REQUEST_TIMEOUT_MS = 15000;
const inFlightRequests = new Map();

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export const apiConfig = {
  isConfigured: Boolean(API_BASE_URL),
  baseUrl: API_BASE_URL,
  apiBaseUrl: API_BASE_URL ? `${API_BASE_URL}/api/v1` : '',
  mode: API_MODE,
  source: apiResolution.source,
  configurationError: API_CONFIGURATION_ERROR,
};

const publicContentTypes = ['coach', 'achievement', 'gallery', 'testimonial', 'event'];

export async function fetchPublicOptions() {
  const [sports, branches] = await Promise.all([
    request('/api/v1/public/sports'),
    request('/api/v1/public/branches'),
  ]);
  return {
    sports: sports?.data || [],
    branches: branches?.data || [],
  };
}

export async function fetchPublicLanding() {
  const [sports, branches, ...content] = await Promise.all([
    request('/api/v1/public/sports'),
    request('/api/v1/public/branches'),
    ...publicContentTypes.map((type) => request(`/api/v1/public/cms/${type}`)),
  ]);
  return {
    sports: sports?.data || [],
    branches: branches?.data || [],
    content: Object.fromEntries(publicContentTypes.map((type, index) => [type, content[index]?.data || []])),
  };
}

export function submitPublicEnquiry(enquiry) {
  return request('/api/v1/public/enquiries', {
    method: 'POST',
    body: JSON.stringify(enquiry),
  });
}

const routes = API_MODE === 'web'
  ? {
      login: '/api/v1/mobile/login', logout: '/api/v1/mobile/logout', forgot: '/api/v1/mobile/forgot-password',
      dashboard: '/api/v1/portal/coach/dashboard', batches: '/api/v1/portal/coach/dashboard',
      students: '/api/v1/portal/coach/dashboard', attendanceStudents: '/api/v1/portal/coach/attendance/students',
      attendance: '/api/v1/portal/coach/attendance',
    }
  : {
      login: '/api/v1/auth/login', logout: '/api/v1/auth/logout', forgot: '/api/v1/auth/forgot-password',
      dashboard: '/api/v1/coach/dashboard', batches: '/api/v1/coach/batches', students: '/api/v1/coach/students',
      attendanceStudents: '/api/v1/coach/attendance/students', attendance: '/api/v1/coach/attendance',
    };

export async function saveSessionToken(token) {
  if (!token) throw new ApiError('The server did not return a session token.');
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  inFlightRequests.clear();
}

export async function clearSessionToken() {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  await SecureStore.deleteItemAsync(USER_KEY);
  inFlightRequests.clear();
}

export async function getSessionToken() {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function getSessionUser() {
  const savedUser = await SecureStore.getItemAsync(USER_KEY);
  if (!savedUser) return null;
  try {
    return JSON.parse(savedUser);
  } catch (error) {
    await SecureStore.deleteItemAsync(USER_KEY);
    throw new ApiError(`Could not restore the saved account profile: ${error.message}`);
  }
}

async function saveSessionUser(user) {
  if (!user || typeof user !== 'object') throw new ApiError('The server did not return an account profile.');
  await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
}

function isRetryableRead(method) {
  return method === 'GET' || method === 'HEAD';
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function networkError(url, error) {
  const reason = error instanceof Error && error.message ? ` ${error.message}` : '';
  const errorMessage = error instanceof Error ? error.message : String(error || '');
  let guidance = ' Check that the device and computer share a network and that the Laravel API is running on port 8000.';
  if (/NoRouteToHost|host unreachable|network is unreachable|ENETUNREACH/i.test(errorMessage)) {
    guidance = ' The device cannot route to this computer address. Restart Expo with --lan, use the same Wi-Fi, and reload the app to get the current LAN address.';
  } else if (/ECONNREFUSED|connection refused/i.test(errorMessage)) {
    guidance = ' Laravel is not accepting connections. Start the canonical website backend with --host 0.0.0.0 --port 8000.';
  } else if (/timed out|timeout|ETIMEDOUT|AbortError/i.test(errorMessage)) {
    guidance = ' The request timed out. Check the Windows Firewall rule for TCP 8000 and disable Wi-Fi client isolation.';
  }
  return new ApiError(`Could not reach the academy API at ${url}.${guidance}${reason}`);
}

async function performRequest(url, options, method) {
  const attempts = isRetryableRead(method) ? 2 : 1;
  let response;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      response = await fetch(url, { ...options, signal: controller.signal });
    } catch (error) {
      clearTimeout(timeout);
      if (attempt + 1 < attempts) {
        await wait(250 * (attempt + 1));
        continue;
      }
      const requestError = controller.signal.aborted
        ? new Error(`Request timed out after ${REQUEST_TIMEOUT_MS / 1000} seconds.`)
        : error;
      throw networkError(url, requestError);
    }
    clearTimeout(timeout);
    if (attempt + 1 < attempts && [502, 503, 504].includes(response.status)) {
      await wait(250 * (attempt + 1));
      continue;
    }
    break;
  }

  if (response.status === 401) {
    await clearSessionToken();
  }

  const responseText = response.status === 204 ? '' : await response.text();
  let body = null;
  if (responseText.trim()) {
    try {
      body = JSON.parse(responseText);
    } catch {
      throw new ApiError(`The academy API returned invalid JSON (HTTP ${response.status}). Check the Laravel API URL and server logs.`, response.status);
    }
  }

  if (!response.ok) {
    const message = body?.message || body?.errors?.email?.[0] || `Request failed (${response.status}).`;
    throw new ApiError(message, response.status);
  }
  return body || {};
}

async function request(path, options = {}) {
  if (!API_BASE_URL) {
    throw new ApiError(API_CONFIGURATION_ERROR || 'Academy server is not configured. Set EXPO_PUBLIC_API_BASE_URL.');
  }

  let url;
  try {
    url = buildApiUrl(API_BASE_URL, path);
  } catch (error) {
    throw new ApiError(`Invalid academy API request URL: ${error.message}`);
  }

  const method = String(options.method || 'GET').toUpperCase();
  const token = await getSessionToken();
  const requestOptions = {
    ...options,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  };
  const canDeduplicate = isRetryableRead(method)
    || (method === 'POST' && !/\/mobile\/(?:login|forgot-password)$/.test(path));
  const requestKey = canDeduplicate
    ? `${method}:${url}:${method === 'POST' ? requestOptions.body || '' : ''}`
    : '';
  if (requestKey && inFlightRequests.has(requestKey)) return inFlightRequests.get(requestKey);

  const pendingRequest = performRequest(url, requestOptions, method);
  if (requestKey) inFlightRequests.set(requestKey, pendingRequest);
  try {
    return await pendingRequest;
  } finally {
    if (requestKey && inFlightRequests.get(requestKey) === pendingRequest) {
      inFlightRequests.delete(requestKey);
    }
  }
}

export async function signIn(identifier, password, accessType = 'coach') {
  const body = await request(routes.login, {
    method: 'POST',
    body: JSON.stringify({
      identifier,
      password,
      ...(API_MODE === 'web' ? { access_type: accessType } : {}),
    }),
  });
  await saveSessionToken(body.token || body.data?.token);
  const user = body.user || body.data?.user;
  await saveSessionUser(user);
  return user;
}

export async function requestPasswordReset(identifier) {
  return request(routes.forgot, {
    method: 'POST',
    body: JSON.stringify({ identifier }),
  });
}

export function signOut() {
  return request(routes.logout, { method: 'POST' }).finally(clearSessionToken);
}

export async function fetchCurrentUser() {
  const body = await request('/api/v1/me');
  const user = body?.data?.user || body?.user;
  await saveSessionUser(user);
  return user;
}

export async function fetchDashboard() {
  if (API_MODE !== 'web') return request(routes.dashboard);
  const user = await getSessionUser();
  const dashboardPaths = {
    super_admin: '/api/v1/dashboard',
    admin: '/api/v1/dashboard',
    sports_in_charge: '/api/v1/portal/sports-in-charge/dashboard',
    enquiry_executive: '/api/v1/crm/dashboard',
    parent: '/api/v1/portal/parent/dashboard',
    student: '/api/v1/portal/student/dashboard',
  };
  const path = dashboardPaths[user?.role] || '/api/v1/portal/coach/dashboard';
  return request(path);
}

export const fetchParentChild = (studentId) => request(`/api/v1/portal/parent/children/${encodeURIComponent(studentId)}`);
export const fetchStudentReport = (studentId) => request(`/api/v1/students/${encodeURIComponent(studentId)}/report-card`);
export const submitParentFeedback = (studentId, message) => request(`/api/v1/students/${encodeURIComponent(studentId)}/parent-feedback`, {
  method: 'POST',
  body: JSON.stringify({ message }),
});
export const fetchAssessmentParameters = () => request('/api/v1/assessment-parameters');
export const createAssessment = (assessment) => request('/api/v1/assessments', {
  method: 'POST',
  body: JSON.stringify(assessment),
});
export const createDietPlan = (plan) => request('/api/v1/diet-plans', {
  method: 'POST',
  body: JSON.stringify(plan),
});
export const requestPromotionReview = (studentId, remarks, recommendation = 'recommend') => request(`/api/v1/students/${encodeURIComponent(studentId)}/promotions`, {
  method: 'POST',
  body: JSON.stringify({ remarks, recommendation }),
});
export const decidePromotionAsAdmin = (promotionId, decision, remarks = null) => request(`/api/v1/promotion-requests/${encodeURIComponent(promotionId)}/decision`, {
  method: 'POST',
  body: JSON.stringify({ decision, remarks }),
});
export const fetchPromotionRequests = (query = '') => request(`/api/v1/promotion-requests${query}`);
export const schedulePromotionReassessment = (promotionId, scheduledAt, pendingAreas = null, coachRemarks = null) => request(`/api/v1/promotion-requests/${encodeURIComponent(promotionId)}/reassessment`, {
  method: 'POST',
  body: JSON.stringify({ scheduled_at: scheduledAt, pending_areas: pendingAreas, coach_remarks: coachRemarks }),
});
export const decidePromotionAsFamily = (promotionId, decision) => request(`/api/v1/promotion-requests/${encodeURIComponent(promotionId)}/parent-decision`, {
  method: 'POST',
  body: JSON.stringify({ decision }),
});
export const createTrainingContent = (content) => request('/api/v1/communication/content', {
  method: 'POST',
  body: JSON.stringify(content),
});
export const createTournament = (tournament) => request('/api/v1/tournaments', {
  method: 'POST',
  body: JSON.stringify(tournament),
});
export const addTournamentParticipants = (tournamentId, studentIds) => request(`/api/v1/tournaments/${encodeURIComponent(tournamentId)}/participants`, {
  method: 'POST',
  body: JSON.stringify({ student_ids: studentIds }),
});
export const respondToParentFeedback = (feedbackId, response) => request(`/api/v1/parent-feedback/${encodeURIComponent(feedbackId)}/response`, {
  method: 'POST',
  body: JSON.stringify({ response }),
});
export const fetchStudents = async (query = '') => {
  if (API_MODE !== 'web') {
    return request(`${routes.students}${query ? `?search=${encodeURIComponent(query)}` : ''}`);
  }

  const user = await getSessionUser();
  const payload = user?.role === 'parent' || user?.role === 'student'
    ? await fetchDashboard()
    : await request(routes.students);
  const data = payload?.data || {};
  if (user?.role === 'parent') {
    const search = query.trim().toLowerCase();
    const children = (data.children || []).filter((row) => !search
      || String(row.student?.name || '').toLowerCase().includes(search)
      || String(row.student?.id || '').toLowerCase().includes(search));
    return { ...payload, data: { ...data, students: children } };
  }
  if (user?.role === 'student') {
    return { ...payload, data: { ...data, students: data.student ? [data.student] : [] } };
  }
  const students = new Map();
  for (const batch of data.batches || []) {
    for (const student of batch.students || []) {
      if (students.has(student.id)) continue;
      students.set(student.id, {
        ...student,
        student_id: student.student_id || student.student_code || String(student.id),
        sport: student.sport || batch.sport,
        branch: student.branch || batch.branch,
        batch: student.batch || { id: batch.id, name: batch.name, branch_id: batch.branch_id },
      });
    }
  }

  const search = query.trim().toLowerCase();
  return {
    ...payload,
    data: {
      ...data,
      students: [...students.values()].filter((student) => !search
        || String(student.name || '').toLowerCase().includes(search)
        || String(student.student_id || '').toLowerCase().includes(search)),
    },
  };
};
export const fetchBatches = async () => {
  const payload = await request(routes.batches);
  if (API_MODE !== 'web') return payload;
  return {
    ...payload,
    data: {
      ...payload?.data,
      batches: payload?.data?.batches || [],
    },
  };
};
export const fetchAttendanceStudents = (batch, date) => {
  const query = new URLSearchParams();
  const batchId = typeof batch === 'object' ? batch?.id : batch;
  if (batchId) query.set('batch_id', String(batchId));
  if (date) query.set('date', date);
  if (API_MODE === 'web' && batch?.branch_id) query.set('branch_id', String(batch.branch_id));
  return request(`${routes.attendanceStudents}?${query.toString()}`);
};
export const submitAttendance = (batch, date, records) => request(routes.attendance, {
  method: 'POST',
  body: JSON.stringify(API_MODE === 'web'
    ? { branch_id: batch.branch_id, batch_id: Number(batch.id), attendance_date: date, records: records.map(({ student_id, status }) => ({ student_id, status })) }
    : { records: records.map((record) => ({ ...record, batch_id: Number(batch.id), date })) }),
});
export const fetchModule = async (path, studentId) => {
  if (API_MODE !== 'web') return request(path);
  const user = await getSessionUser();
  if ((user?.role === 'super_admin' || user?.role === 'admin') && path === '/api/v1/coach/promotions') {
    return fetchPromotionRequests();
  }
  if (user?.role === 'parent' || user?.role === 'student') {
    const profileModules = {
      '/api/v1/coach/attendance': 'attendance',
      '/api/v1/coach/performance': 'assessments',
      '/api/v1/coach/promotions': 'promotion_history',
      '/api/v1/coach/diet-plans': 'diet_plans',
      '/api/v1/coach/payments': 'fee_records',
      '/api/v1/coach/certificates': 'certificates',
    };
    const profileKey = profileModules[path];
    if (profileKey) {
      const selectedStudentId = studentId || user.student_id;
      if (!selectedStudentId) throw new ApiError('Select a linked student profile first.');
      const payload = user.role === 'parent'
        ? await fetchParentChild(selectedStudentId)
        : await fetchDashboard();
      const profile = payload?.data || payload;
      const records = profileKey === 'attendance'
        ? profile?.student?.attendances || []
        : profileKey === 'assessments'
          ? profile?.assessments || []
          : profileKey === 'promotion_history'
            ? profile?.promotion_history || []
            : profileKey === 'diet_plans'
              ? profile?.shared_records?.diet_plans || []
              : profileKey === 'fee_records'
                ? profile?.fee_summary?.records || []
                : profile?.shared_records?.certificates || [];
      return { data: records };
    }

    if (path === '/api/v1/coach/training') {
      const query = studentId ? `?student_id=${encodeURIComponent(studentId)}` : '';
      return request(`/api/v1/communication/feed${query}`);
    }
    const familyPaths = {
      '/api/v1/coach/feedback': '/api/v1/parent-feedback',
      '/api/v1/coach/tournaments': '/api/v1/tournaments',
      '/api/v1/coach/notifications': '/api/v1/notifications',
    };
    return request(familyPaths[path] || path);
  }
  if (path === '/api/v1/coach/payments' && user?.role === 'coach') {
    const payload = await fetchDashboard();
    const students = new Map();
    for (const batch of payload?.data?.batches || []) {
      for (const student of batch.students || []) {
        if (students.has(student.id)) continue;
        const summary = student.fee_summary;
        students.set(student.id, {
          id: student.id,
          name: student.name,
          title: student.name,
          student_name: student.name,
          fee_summary: summary || null,
          description: summary
            ? `Total ${summary.total}; paid ${summary.paid}; remaining ${summary.remaining}.`
            : 'No fee summary is available.',
        });
      }
    }
    return { data: [...students.values()] };
  }
  const webPaths = {
    '/api/v1/coach/attendance': '/api/v1/portal/coach/attendance',
    '/api/v1/coach/performance': '/api/v1/assessments',
    '/api/v1/coach/promotions': '/api/v1/portal/coach/promotions',
    '/api/v1/coach/training': '/api/v1/training-schedules',
    '/api/v1/coach/diet-plans': '/api/v1/diet-plans',
    '/api/v1/coach/feedback': '/api/v1/parent-feedback',
    '/api/v1/coach/tournaments': '/api/v1/tournaments',
    '/api/v1/coach/notifications': '/api/v1/notifications',
    '/api/v1/coach/certificates': '/api/v1/certificates',
  };
  const resolved = webPaths[path] || path.replace('/api/v1/coach/students/', '/api/v1/portal/coach/students/');
  return request(resolved);
};
