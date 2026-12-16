import * as FileSystem from 'expo-file-system/legacy';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { buildApiUrl, resolveApiConfig } from './apiConfigResolver';
import { deleteStoredItem, getStoredItem, setStoredItem } from '../utils/storage';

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
const PUSH_TOKEN_KEY = 'kpsa-push-token';
const EAS_PROJECT_ID = Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;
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
  pushNotificationsAvailable: Boolean(EAS_PROJECT_ID) && Device.isDevice,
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
  await setStoredItem(TOKEN_KEY, token);
  inFlightRequests.clear();
}

export async function clearSessionToken() {
  await deleteStoredItem(TOKEN_KEY);
  await deleteStoredItem(USER_KEY);
  inFlightRequests.clear();
}

export async function getSessionToken() {
  return getStoredItem(TOKEN_KEY);
}

export async function downloadPrivateDietDocument(planId, revisionId = null) {
  if (!API_BASE_URL) {
    throw new ApiError(API_CONFIGURATION_ERROR || 'Academy server is not configured.');
  }
  const plan = Number(planId);
  const revision = revisionId === null ? null : Number(revisionId);
  if (!Number.isSafeInteger(plan) || plan < 1 || (revision !== null && (!Number.isSafeInteger(revision) || revision < 1))) {
    throw new ApiError('The selected diet document has an invalid record reference.');
  }
  if (!FileSystem.cacheDirectory) {
    throw new ApiError('Private document storage is unavailable on this device.');
  }
  const token = await getSessionToken();
  if (!token) throw new ApiError('Sign in again to access this private document.', 401);

  const documentPath = revision === null
    ? `/api/v1/diet-plans/${encodeURIComponent(plan)}/document`
    : `/api/v1/diet-plans/${encodeURIComponent(plan)}/history/${encodeURIComponent(revision)}/document`;
  const url = buildApiUrl(API_BASE_URL, documentPath);
  const temporaryUri = `${FileSystem.cacheDirectory}kpsa-diet-${plan}-${Date.now()}.download`;
  const result = await FileSystem.downloadAsync(url, temporaryUri, {
    headers: {
      Accept: 'application/octet-stream',
      Authorization: `Bearer ${token}`,
    },
  });

  if (result.status === 401) {
    await clearSessionToken();
    await FileSystem.deleteAsync(result.uri, { idempotent: true });
    throw new ApiError('Your session expired. Sign in again to access this document.', 401);
  }
  if (result.status !== 200) {
    await FileSystem.deleteAsync(result.uri, { idempotent: true });
    throw new ApiError(`Private document download failed (HTTP ${result.status}).`, result.status);
  }

  const contentType = Object.entries(result.headers || {})
    .find(([name]) => name.toLowerCase() === 'content-type')?.[1]
    ?.split(';', 1)[0]
    ?.trim()
    ?.toLowerCase();
  const extension = {
    'application/pdf': 'pdf',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
  }[contentType];
  if (!extension) {
    await FileSystem.deleteAsync(result.uri, { idempotent: true });
    throw new ApiError('The academy returned an unsupported private document type.');
  }

  const finalUri = `${FileSystem.cacheDirectory}kpsa-diet-${plan}-${revision || 'current'}-${Date.now()}.${extension}`;
  await FileSystem.moveAsync({ from: result.uri, to: finalUri });

  return finalUri;
}

export async function getSessionUser() {
  const savedUser = await getStoredItem(USER_KEY);
  if (!savedUser) return null;
  try {
    return JSON.parse(savedUser);
  } catch (error) {
    await deleteStoredItem(USER_KEY);
    throw new ApiError(`Could not restore the saved account profile: ${error.message}`);
  }
}

async function saveSessionUser(user) {
  if (!user || typeof user !== 'object') throw new ApiError('The server did not return an account profile.');
  await setStoredItem(USER_KEY, JSON.stringify(user));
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
    guidance = ' The request timed out. Confirm the canonical Laravel backend is running on 0.0.0.0:8000 (not a legacy server bound to localhost), then check the Windows Firewall rule for TCP 8000 and Wi-Fi client isolation.';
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

export async function signOut() {
  await unregisterPushNotifications();
  await request(routes.logout, { method: 'POST' });
  await clearSessionToken();
}

export async function fetchCurrentUser() {
  const body = await request('/api/v1/me');
  const user = body?.data?.user || body?.user;
  await saveSessionUser(user);
  return user;
}

export async function updateAccountProfile(profile) {
  const body = await request('/api/v1/me', {
    method: 'PUT',
    body: JSON.stringify(profile),
  });
  const user = body?.data?.user || body?.user;
  await saveSessionUser(user);
  return user;
}

export function updateAccountPassword(password) {
  return request('/api/v1/me/password', {
    method: 'PUT',
    body: JSON.stringify(password),
  });
}

export async function hasRegisteredPushNotifications() {
  return Boolean(await getStoredItem(PUSH_TOKEN_KEY));
}

export async function registerPushNotifications() {
  if (!Device.isDevice) {
    throw new ApiError('Push notifications require a physical Android or iOS device.');
  }
  if (!EAS_PROJECT_ID) {
    throw new ApiError('Push setup is incomplete. Configure EXPO_PUBLIC_EAS_PROJECT_ID and build the app with EAS.');
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('academy-updates', {
      name: 'Academy updates',
      importance: AndroidImportance.HIGH,
    });
  }
  let permission = await Notifications.getPermissionsAsync();
  if (permission.status !== 'granted') permission = await Notifications.requestPermissionsAsync();
  if (permission.status !== 'granted') {
    throw new ApiError('Notification permission is disabled for this app in device settings.');
  }
  const tokenResult = await Notifications.getExpoPushTokenAsync({ projectId: EAS_PROJECT_ID });
  const token = tokenResult.data;
  await request('/api/v1/mobile/push-token', {
    method: 'PUT',
    body: JSON.stringify({ token, platform: Platform.OS }),
  });
  await setStoredItem(PUSH_TOKEN_KEY, token);
  return token;
}

export async function unregisterPushNotifications() {
  const token = await getStoredItem(PUSH_TOKEN_KEY);
  if (!token) return;
  await request('/api/v1/mobile/push-token', {
    method: 'DELETE',
    body: JSON.stringify({ token }),
  });
  await deleteStoredItem(PUSH_TOKEN_KEY);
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
export const fetchFeedbackMessages = (feedbackId) => request(`/api/v1/parent-feedback/${encodeURIComponent(feedbackId)}/messages`);
export const sendFeedbackMessage = (feedbackId, message) => request(`/api/v1/parent-feedback/${encodeURIComponent(feedbackId)}/messages`, {
  method: 'POST',
  body: JSON.stringify({ message }),
});
export const fetchAssessmentParameters = () => request('/api/v1/assessment-parameters');
export const fetchFeeInstallments = (feeRecordId) => request(`/api/v1/fees/${encodeURIComponent(feeRecordId)}/installments`);
export const fetchPaymentTransactions = (feeRecordId) => request(`/api/v1/fees/${encodeURIComponent(feeRecordId)}/payment-transactions`);
export const fetchPaymentReceipt = (paymentId) => request(`/api/v1/payments/${encodeURIComponent(paymentId)}/receipt`);
export const createPaymentIntent = (feeRecordId, amount, idempotencyKey) => request(`/api/v1/fees/${encodeURIComponent(feeRecordId)}/payment-intents`, {
  method: 'POST',
  body: JSON.stringify({
    amount,
    ...(idempotencyKey ? { idempotency_key: idempotencyKey } : {}),
  }),
});
export const createAssessment = (assessment) => request('/api/v1/assessments', {
  method: 'POST',
  body: JSON.stringify(assessment),
});
export const createDietPlan = (plan) => request('/api/v1/diet-plans', {
  method: 'POST',
  body: JSON.stringify(plan),
});
export const updateDietPlan = (planId, plan) => request(`/api/v1/diet-plans/${encodeURIComponent(planId)}`, {
  method: 'PATCH',
  body: JSON.stringify(plan),
});
export const submitDietPlan = (planId) => request(`/api/v1/diet-plans/${encodeURIComponent(planId)}/submit`, { method: 'POST' });
export const publishDietPlan = (planId) => request(`/api/v1/diet-plans/${encodeURIComponent(planId)}/publish`, { method: 'POST' });
export const assignDietPlan = (planId, studentIds, startsAt = null, endsAt = null) => request(`/api/v1/diet-plans/${encodeURIComponent(planId)}/assign`, {
  method: 'POST',
  body: JSON.stringify({
    student_ids: studentIds,
    ...(startsAt ? { starts_at: startsAt } : {}),
    ...(endsAt ? { ends_at: endsAt } : {}),
  }),
});
export const requestPromotionReview = (studentId, remarks, recommendation = 'recommend', assessmentId = null) => request(`/api/v1/students/${encodeURIComponent(studentId)}/promotions`, {
  method: 'POST',
  body: JSON.stringify({
    remarks,
    recommendation,
    ...(assessmentId ? { assessment_id: assessmentId } : {}),
  }),
});
export const fetchPromotionRules = () => request('/api/v1/promotion-rules');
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
export const createTrainingSession = (session) => request('/api/v1/training-schedules', {
  method: 'POST',
  body: JSON.stringify(session),
});
export const updateTrainingSession = (scheduleId, session) => request(`/api/v1/training-schedules/${encodeURIComponent(scheduleId)}`, {
  method: 'PUT',
  body: JSON.stringify(session),
});
export const submitTrainingPlan = (scheduleId) => request(`/api/v1/training-schedules/${encodeURIComponent(scheduleId)}/submit`, { method: 'POST' });
export const publishTrainingPlan = (scheduleId) => request(`/api/v1/training-schedules/${encodeURIComponent(scheduleId)}/publish`, { method: 'POST' });
export const assignTrainingPlan = (scheduleId, studentIds) => request(`/api/v1/training-schedules/${encodeURIComponent(scheduleId)}/assign`, {
  method: 'POST',
  body: JSON.stringify({ student_ids: studentIds }),
});
export const createTournament = (tournament) => request('/api/v1/tournaments', {
  method: 'POST',
  body: JSON.stringify(tournament),
});
export const addTournamentParticipants = (tournamentId, studentIds) => request(`/api/v1/tournaments/${encodeURIComponent(tournamentId)}/participants`, {
  method: 'POST',
  body: JSON.stringify({ student_ids: studentIds }),
});
export const respondTournamentConsent = (participantId, decision, note = null) => request(`/api/v1/tournament-participants/${encodeURIComponent(participantId)}/consent`, {
  method: 'POST',
  body: JSON.stringify({ decision, note }),
});
export const respondToParentFeedback = (feedbackId, response) => request(`/api/v1/parent-feedback/${encodeURIComponent(feedbackId)}/response`, {
  method: 'POST',
  body: JSON.stringify({ response }),
});
export const markNotificationRead = (notificationId) => request(`/api/v1/notifications/${encodeURIComponent(notificationId)}/read`, { method: 'POST' });
export const markAllNotificationsRead = () => request('/api/v1/notifications/read-all', { method: 'POST' });
export const fetchStudents = async (query = '') => {
  if (API_MODE !== 'web') {
    return request(`${routes.students}${query ? `?search=${encodeURIComponent(query)}` : ''}`);
  }

  const user = await getSessionUser();
  const payload = user?.role === 'parent'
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
export const fetchAttendanceStudents = (batch, date, sessionKey = 'default', sessionId = null) => {
  const query = new URLSearchParams();
  const batchId = typeof batch === 'object' ? batch?.id : batch;
  if (batchId) query.set('batch_id', String(batchId));
  if (date) query.set('date', date);
  if (sessionKey) query.set('session_key', String(sessionKey));
  if (sessionId) query.set('session_id', String(sessionId));
  if (API_MODE === 'web' && batch?.branch_id) query.set('branch_id', String(batch.branch_id));
  return request(`${routes.attendanceStudents}?${query.toString()}`);
};
export const submitAttendance = (batch, date, records, sessionKey = 'default', sessionId = null) => request(routes.attendance, {
  method: 'POST',
  body: JSON.stringify(API_MODE === 'web'
    ? {
        branch_id: batch.branch_id,
        batch_id: Number(batch.id),
        attendance_date: date,
        session_key: sessionKey,
        ...(sessionId ? { session_id: Number(sessionId) } : {}),
        records,
      }
    : { records: records.map((record) => ({ ...record, batch_id: Number(batch.id), date, session_key: sessionKey })) }),
});
export const correctAttendance = (attendanceId, status, reason) => request(`/api/v1/attendance/${encodeURIComponent(attendanceId)}/correction`, {
  method: 'POST',
  body: JSON.stringify({ status, reason }),
});
export const ensureTrainingOccurrence = (scheduleId) => request(`/api/v1/training-schedules/${encodeURIComponent(scheduleId)}/occurrence`, {
  method: 'POST',
});
export const updateTrainingOccurrence = (occurrenceId, updates) => request(`/api/v1/training-session-occurrences/${encodeURIComponent(occurrenceId)}`, {
  method: 'PATCH',
  body: JSON.stringify(updates),
});
export const fetchLeaveRequests = () => request('/api/v1/attendance/leave-requests');
export const submitLeaveRequest = (studentId, batchId, leaveDate, reason) => request('/api/v1/attendance/leave-requests', {
  method: 'POST',
  body: JSON.stringify({
    student_id: Number(studentId),
    batch_id: Number(batchId),
    leave_date: leaveDate,
    reason,
  }),
});
export const cancelLeaveRequest = (leaveRequestId) => request(`/api/v1/attendance/leave-requests/${encodeURIComponent(leaveRequestId)}`, {
  method: 'DELETE',
});
export const reviewLeaveRequest = (leaveRequestId, status, reviewRemarks) => request(`/api/v1/attendance/leave-requests/${encodeURIComponent(leaveRequestId)}/review`, {
  method: 'POST',
  body: JSON.stringify({
    status,
    ...(reviewRemarks ? { review_remarks: reviewRemarks } : {}),
  }),
});
export const respondToLeaveRequest = (leaveRequestId, parentResponse) => request(`/api/v1/attendance/leave-requests/${encodeURIComponent(leaveRequestId)}/response`, {
  method: 'PATCH',
  body: JSON.stringify({ parent_response: parentResponse }),
});
export const fetchModule = async (path, studentId) => {
  if (API_MODE !== 'web') return request(path);
  const user = await getSessionUser();
  if ((user?.role === 'super_admin' || user?.role === 'admin') && path === '/api/v1/coach/promotions') {
    return fetchPromotionRequests();
  }
  if (user?.role === 'parent') {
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
      const selectedStudentId = studentId;
      if (!selectedStudentId) throw new ApiError('Select a linked student profile first.');
      const payload = await fetchParentChild(selectedStudentId);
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
