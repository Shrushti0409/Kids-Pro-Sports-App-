import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Card, Label, Page, ScreenHeader, StatCard, StatusPill } from '../../components/UI';
import DateTimeField from '../../components/DateTimeField';
import FeedbackConversation from '../../components/FeedbackConversation';
import PrivateDietDocumentButton from '../../components/PrivateDietDocumentButton';
import { useNotifications } from '../../components/NotificationProvider';
import { useTheme } from '../../theme/ThemeContext';
import { formatDate, formatDateTime, getLocalDateString } from '../../utils/dateFormat';
import {
  apiConfig,
  addTournamentParticipants,
  createAssessment,
  createDietPlan,
  createTournament,
  createTrainingContent,
  createTrainingSession,
  createPaymentIntent,
  decidePromotionAsFamily,
  decidePromotionAsAdmin as decideAdminPromotion,
  fetchAssessmentParameters,
  fetchDashboard,
  fetchPromotionRules,
  fetchPaymentReceipt,
  fetchModule,
  getSessionUser,
  markAllNotificationsRead,
  markNotificationRead,
  ensureTrainingOccurrence,
  requestPromotionReview,
  respondTournamentConsent,
  updateTrainingOccurrence,
} from '../../services/api';

const moduleInfo = {
  students: { title: 'Students', eyebrow: 'ACADEMY RECORDS', description: 'Browse student records visible to your account.', path: '/api/v1/students' },
  batches: { title: 'Batches', eyebrow: 'ACADEMY PROGRAMS', description: 'Review academy batches available to your account.', path: '/api/v1/batches' },
  sports: { title: 'Sports', eyebrow: 'ACADEMY PROGRAMS', description: 'Review active sports and programs.', path: '/api/v1/sports' },
  branches: { title: 'Branches', eyebrow: 'ACADEMY LOCATIONS', description: 'Review locations available to your account.', path: '/api/v1/branches' },
  users: { title: 'User accounts', eyebrow: 'ACADEMY ADMINISTRATION', description: 'Review account records permitted for your role.', path: '/api/v1/users' },
  'attendance-history': { title: 'Attendance', eyebrow: 'ACADEMY RECORDS', description: 'Review attendance records available to your account.', path: '/api/v1/attendance' },
  'admission-approvals': { title: 'Admission approvals', eyebrow: 'SPORTS IN-CHARGE', description: 'Review admissions requiring your authorized sports and branch scope.', path: '/api/v1/portal/sports-in-charge/admission-approvals' },
  'crm-enquiries': { title: 'Enquiries', eyebrow: 'ENQUIRY WORKSPACE', description: 'Review enquiries visible under the academy CRM access rules.', path: '/api/v1/crm/enquiries' },
  'crm-follow-ups-today': { title: 'Follow-ups due today', eyebrow: 'ENQUIRY WORKSPACE', description: 'Review follow-ups scheduled for today.', path: '/api/v1/crm/follow-ups?bucket=today' },
  'crm-follow-ups-upcoming': { title: 'Upcoming follow-ups', eyebrow: 'ENQUIRY WORKSPACE', description: 'Review upcoming scheduled follow-ups.', path: '/api/v1/crm/follow-ups?bucket=upcoming' },
  'crm-follow-ups-overdue': { title: 'Overdue follow-ups', eyebrow: 'ENQUIRY WORKSPACE', description: 'Review overdue scheduled follow-ups.', path: '/api/v1/crm/follow-ups?bucket=overdue' },
  'matches-sessions': { title: 'Matches and sessions', eyebrow: 'BATCH WORKSPACE', description: 'Review scheduled sessions linked to your selected batch.', path: '/api/v1/demo-sessions' },
  performance: { title: 'Performance', eyebrow: 'ATHLETE DEVELOPMENT', description: 'Review assessments, scores, and student progress.', path: '/api/v1/coach/performance' },
  promotions: { title: 'Promotions', eyebrow: 'NEXT LEVEL', description: 'Review promotion history for students in your assigned batches.', path: '/api/v1/coach/promotions' },
  attendance: { title: 'Attendance history', eyebrow: 'TRAINING RECORD', description: 'Review attendance updates for this student.', path: '/api/v1/coach/attendance' },
  training: { title: 'Training schedules', eyebrow: 'ON THE FIELD', description: 'Review upcoming training sessions assigned to your batches.', path: '/api/v1/coach/training' },
  diet: { title: 'Diet plans', eyebrow: 'ATHLETE WELLNESS', description: 'View academy-managed meal plans assigned to your batches.', path: '/api/v1/coach/diet-plans' },
  feedback: { title: 'Parent feedback', eyebrow: 'FAMILY CONNECTION', description: 'Review parent feedback records for students you coach.', path: '/api/v1/coach/feedback' },
  tournaments: { title: 'Tournaments', eyebrow: 'COMPETITION', description: 'Browse academy tournament events.', path: '/api/v1/coach/tournaments' },
  notifications: { title: 'Notifications', eyebrow: 'ACADEMY UPDATES', description: 'Review updates sent to your academy account.', path: '/api/v1/coach/notifications' },
  payments: { title: 'Fees and payments', eyebrow: 'ACADEMY ACCOUNT', description: 'Review fee records and payment status.', path: '/api/v1/coach/payments' },
  certificates: { title: 'Certificates', eyebrow: 'ACHIEVEMENTS', description: 'Review certificates issued to this student.', path: '/api/v1/coach/certificates' },
};

function getItems(payload) {
  const values = payload?.data?.data
    || payload?.data?.items
    || payload?.data?.requests?.data
    || payload?.data?.enquiries?.items
    || payload?.items
    || payload?.data
    || [];
  return Array.isArray(values) ? values : [];
}

function parseAssessmentScores(parameters, scores) {
  const parsedScores = {};
  const errors = {};
  for (const parameter of parameters) {
    const rawValue = scores[parameter.code];
    const value = Number(rawValue);
    if (rawValue === undefined || String(rawValue).trim() === ''
      || !Number.isFinite(value) || value < 0 || value > Number(parameter.maximum_score)) {
      errors[parameter.code] = `Enter a score from 0 to ${parameter.maximum_score}.`;
      continue;
    }
    parsedScores[parameter.code] = value;
  }
  const firstError = Object.values(errors)[0];
  return { scores: parsedScores, errors, error: firstError };
}

export default function ModuleScreen() {
  const { slug, studentId, batchId: routeBatchId, feedbackId } = useLocalSearchParams();
  const { colors } = useTheme();
  const notify = useNotifications();
  const info = moduleInfo[String(slug)] || { title: 'Academy module', eyebrow: 'KPSA STAFF', description: 'This module is part of the coach workspace.', path: '' };
  const selectedStudentId = Array.isArray(studentId) ? studentId[0] : studentId;
  const initialBatchId = Array.isArray(routeBatchId) ? routeBatchId[0] : routeBatchId;
  const modulePath = slug === 'training' && initialBatchId
    ? `/api/v1/training-schedules?batch_id=${encodeURIComponent(initialBatchId)}`
    : info.path;
  const [items, setItems] = useState([]);
  const [user, setUser] = useState(null);
  const [batches, setBatches] = useState([]);
  const [batchId, setBatchId] = useState('');
  const [assessmentStudentId, setAssessmentStudentId] = useState('');
  const [parameters, setParameters] = useState([]);
  const [assessmentType, setAssessmentType] = useState('weekly');
  const [scores, setScores] = useState({});
  const [remarks, setRemarks] = useState('');
  const [recommendation, setRecommendation] = useState('recommend');
  const [promotionCriteria, setPromotionCriteria] = useState(null);
  const [promotionRules, setPromotionRules] = useState([]);
  const [assessmentDate, setAssessmentDate] = useState(getLocalDateString());
  const [promotionStatusFilter, setPromotionStatusFilter] = useState('all');
  const [promotionErrors, setPromotionErrors] = useState({});
  const [entryTitle, setEntryTitle] = useState('');
  const [entryDescription, setEntryDescription] = useState('');
  const [dietCategory, setDietCategory] = useState('guidance');
  const [dietAgeGroup, setDietAgeGroup] = useState('');
  const [dietMinWeight, setDietMinWeight] = useState('');
  const [dietMaxWeight, setDietMaxWeight] = useState('');
  const [dietMinHeight, setDietMinHeight] = useState('');
  const [dietMaxHeight, setDietMaxHeight] = useState('');
  const [trainingCategory, setTrainingCategory] = useState('training_content');
  const [trainingMode, setTrainingMode] = useState('content');
  const [sessionTitle, setSessionTitle] = useState('');
  const [sessionDate, setSessionDate] = useState(getLocalDateString());
  const [sessionStartTime, setSessionStartTime] = useState('16:00');
  const [sessionEndTime, setSessionEndTime] = useState('17:00');
  const [sessionVenue, setSessionVenue] = useState('');
  const [sessionObjective, setSessionObjective] = useState('');
  const [sessionWarmup, setSessionWarmup] = useState('');
  const [sessionMain, setSessionMain] = useState('');
  const [sessionSkills, setSessionSkills] = useState('');
  const [sessionFitness, setSessionFitness] = useState('');
  const [sessionEquipment, setSessionEquipment] = useState('');
  const [sessionRemarks, setSessionRemarks] = useState('');
  const [scheduleStatus, setScheduleStatus] = useState('scheduled');
  const [classType, setClassType] = useState('Regular');
  const [tournamentLevel, setTournamentLevel] = useState('district');
  const [startsOn, setStartsOn] = useState(getLocalDateString());
  const [endsOn, setEndsOn] = useState('');
  const [tournamentCategory, setTournamentCategory] = useState('');
  const [organizingAuthority, setOrganizingAuthority] = useState('');
  const [tournamentLocation, setTournamentLocation] = useState('');
  const [tournamentCity, setTournamentCity] = useState('');
  const [reportingAt, setReportingAt] = useState('');
  const [competitionSchedule, setCompetitionSchedule] = useState('');
  const [eligibilityCriteria, setEligibilityCriteria] = useState('');
  const [ageCategory, setAgeCategory] = useState('');
  const [weightCategory, setWeightCategory] = useState('');
  const [registrationDeadline, setRegistrationDeadline] = useState('');
  const [participationFee, setParticipationFee] = useState('');
  const [rulesAndInstructions, setRulesAndInstructions] = useState('');
  const [requiredDocuments, setRequiredDocuments] = useState('');
  const [coachRemarks, setCoachRemarks] = useState('');
  const [dietForBatch, setDietForBatch] = useState(true);
  const [saving, setSaving] = useState(false);
  const [paymentBusy, setPaymentBusy] = useState('');
  const [paymentAmounts, setPaymentAmounts] = useState({});
  const [paymentMessage, setPaymentMessage] = useState('');
  const [formMessage, setFormMessage] = useState('');
  const [scheduleEdits, setScheduleEdits] = useState({});
  const [respondingTo, setRespondingTo] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!apiConfig.isConfigured || !info.path) return;
    setLoading(true);
    setError('');
    try {
      const [currentUser, payload] = await Promise.all([
        getSessionUser(),
        fetchModule(modulePath, selectedStudentId),
      ]);
      setUser(currentUser);
      const records = getItems(payload);
      setItems(slug === 'matches-sessions' && initialBatchId
        ? records.filter((item) => String(item.batch_id) === String(initialBatchId))
        : records);
      if (currentUser?.role === 'coach' && ['performance', 'diet', 'promotions', 'training', 'tournaments'].includes(String(slug))) {
        const dashboardPayload = await fetchDashboard();
        const dashboardData = dashboardPayload?.data || dashboardPayload;
        const batchRows = dashboardData?.batches || [];
        setBatches(batchRows);
        setBatchId((current) => current || String(batchRows[0]?.id || ''));
        setAssessmentStudentId((current) => current || String(batchRows[0]?.students?.[0]?.id || ''));
        if (slug === 'performance') {
          const parameterPayload = await fetchAssessmentParameters();
          const parameterRows = parameterPayload?.data?.data || parameterPayload?.data || [];
          setParameters(Array.isArray(parameterRows) ? parameterRows : []);
        }
        if (slug === 'promotions') {
          const [parameterPayload, rulePayload] = await Promise.all([
            fetchAssessmentParameters(),
            fetchPromotionRules(),
          ]);
          const parameterRows = parameterPayload?.data?.data || parameterPayload?.data || [];
          const ruleRows = rulePayload?.data?.data || rulePayload?.data || [];
          setParameters(Array.isArray(parameterRows) ? parameterRows : []);
          setPromotionRules(Array.isArray(ruleRows) ? ruleRows : []);
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [info.path, initialBatchId, modulePath, selectedStudentId, slug]);

  const selectedBatch = batches.find((batch) => String(batch.id) === batchId);
  const selectedStudents = selectedBatch?.students || [];
  const selectedAssessmentStudent = selectedStudents.find((student) => String(student.id) === assessmentStudentId) || selectedStudents[0];
  const promotionRule = promotionRules.find((rule) => (
    rule.course_type === selectedBatch?.course?.course_type
    && Number(rule.sport_id) === Number(selectedBatch?.sport_id)
  )) || promotionRules.find((rule) => (
    rule.course_type === selectedBatch?.course?.course_type
    && rule.sport_id === null
  ));
  const promotionStatusLabels = {
    pending_coach_recommendation: 'Coach review',
    pending_parent_approval: 'Parent approval',
    pending_admin_approval: 'Management approval',
    eligible: 'Eligible',
    approved: 'Approved',
    rejected: 'Rejected',
    reassessment_required: 'Reassessment',
    not_eligible: 'Not eligible',
  };
  const promotionStatusTone = {
    pending_coach_recommendation: 'warning',
    pending_parent_approval: 'warning',
    pending_admin_approval: 'warning',
    eligible: 'cyan',
    approved: 'success',
    rejected: 'danger',
    reassessment_required: 'warning',
    not_eligible: 'danger',
  };

  const validatePromotionForm = () => {
    const errors = {};
    if (!selectedBatch) errors.batch = 'Select an assigned batch.';
    if (!selectedAssessmentStudent) errors.student = 'Select an assigned student.';
    if (!assessmentType) errors.assessmentType = 'Select an assessment type.';
    const date = new Date(`${assessmentDate}T12:00:00`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(assessmentDate) || Number.isNaN(date.getTime())) {
      errors.assessmentDate = 'Choose a valid assessment date.';
    } else if (assessmentDate > getLocalDateString()) {
      errors.assessmentDate = 'Assessment date cannot be in the future.';
    }
    if (!parameters.length) errors.parameters = 'No active assessment parameters are configured.';
    const parsed = parseAssessmentScores(parameters, scores);
    Object.assign(errors, Object.fromEntries(
      Object.entries(parsed.errors).map(([code, message]) => [`score.${code}`, message]),
    ));
    if (!['recommend', 'reassessment'].includes(recommendation)) {
      errors.recommendation = 'Choose a coach decision.';
    }
    if (remarks.length > 5000) {
      errors.remarks = 'Coach remarks cannot exceed 5000 characters.';
    }
    return errors;
  };

  const clearPromotionError = (key) => {
    setPromotionErrors((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  };
  const promotionItems = slug === 'promotions'
    ? items.filter((item) => promotionStatusFilter === 'all' || item.status === promotionStatusFilter)
    : items;
  const promotionCounts = slug === 'promotions'
    ? {
        pending: items.filter((item) => ['pending_coach_recommendation', 'pending_parent_approval', 'pending_admin_approval', 'eligible'].includes(item.status)).length,
        approved: items.filter((item) => item.status === 'approved').length,
        rejected: items.filter((item) => item.status === 'rejected').length,
        reassessment: items.filter((item) => item.status === 'reassessment_required').length,
      }
    : null;

  const saveAssessment = async () => {
    const student = selectedAssessmentStudent;
    if (!selectedBatch || !student) {
      setFormMessage('Select an assigned batch and student before saving.');
      return;
    }
    const parsed = parseAssessmentScores(parameters, scores);
    if (parsed.error) {
      setFormMessage(parsed.error);
      return;
    }
    setSaving(true);
    setFormMessage('');
    try {
      await createAssessment({
        student_id: Number(student.id),
        batch_id: Number(selectedBatch.id),
        schedule_status: scheduleStatus,
        class_type: classType.trim() || null,
        assessment_type: assessmentType,
        assessed_at: getLocalDateString(),
        scores: parsed.scores,
        remarks: remarks.trim() || null,
      });
      setFormMessage('');
      notify('Assessment saved and shared with the academy.', 'success');
      setScores({});
      setRemarks('');
      setDietAgeGroup('');
      setDietMinWeight('');
      setDietMaxWeight('');
      setDietMinHeight('');
      setDietMaxHeight('');
      const refreshed = await fetchModule(modulePath, selectedStudentId);
      setItems(getItems(refreshed));
    } catch (err) {
      setFormMessage('');
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const addStudentToTournament = async (tournament) => {
    if (!selectedAssessmentStudent) {
      setFormMessage('Select an assigned student first.');
      return;
    }
    setRespondingTo(String(tournament.id));
    setFormMessage('');
    try {
      await addTournamentParticipants(tournament.id, [Number(selectedAssessmentStudent.id)]);
      setFormMessage('');
      notify(`${selectedAssessmentStudent.name} was added to ${tournament.name}.`, 'success');
    } catch (err) {
      setFormMessage('');
      notify(err.message, 'error');
    } finally {
      setRespondingTo('');
    }
  };

  const decideTournamentConsent = async (participant, decision) => {
    setRespondingTo(String(participant.id));
    try {
      await respondTournamentConsent(participant.id, decision);
      notify(`Tournament consent ${decision}.`, 'success');
      const refreshed = await fetchModule(modulePath, selectedStudentId);
      setItems(getItems(refreshed));
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setRespondingTo('');
    }
  };

  const confirmTournamentConsent = (participant, decision) => {
    Alert.alert(
      decision === 'approved' ? 'Approve participation?' : 'Decline participation?',
      `This response will be shared with the academy coach.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: decision === 'approved' ? 'Approve' : 'Decline', style: decision === 'approved' ? 'default' : 'destructive', onPress: () => decideTournamentConsent(participant, decision) },
      ],
    );
  };

  const updateNotification = async (item, action) => {
    setRespondingTo(String(item.id));
    try {
      await markNotificationRead(item.id);
      await load();
      notify('Notification marked as read.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setRespondingTo('');
    }
  };

  const markAllRead = async () => {
    setRespondingTo('all');
    try {
      await markAllNotificationsRead();
      await load();
      notify('All notifications marked as read.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setRespondingTo('');
    }
  };

  const openNotification = async (item) => {
    if (!item.read_at) {
      try {
        await markNotificationRead(item.id);
      } catch (err) {
        notify(err.message, 'error');
      }
    }
    const context = item.data?.context || {};
    if (context.feedback_id) {
      router.push({ pathname: '/module/[slug]', params: { slug: 'feedback', feedbackId: String(context.feedback_id) } });
      return;
    }
    if (context.tournament_id) {
      router.push({ pathname: '/module/[slug]', params: { slug: 'tournaments', tournamentId: String(context.tournament_id) } });
      return;
    }
    const event = String(item.data?.event || '');
    if (event.startsWith('attendance.')) router.push('/attendance');
    else if (event.startsWith('fee.')) router.push('/module/payments');
    else if (event.startsWith('promotion.')) router.push('/module/promotions');
    else if (event.startsWith('training.') || event.startsWith('schedule.')) router.push('/module/training');
    else router.push('/module/notifications');
  };

  const decidePromotionAsAdmin = async (promotion, decision) => {
    Alert.alert(
      `${decision === 'approved' ? 'Approve' : 'Reject'} promotion?`,
      decision === 'approved'
        ? 'Eligibility will be verified again. If confirmed, the student level and optional target batch will be updated.'
        : 'The promotion request will be rejected and recorded in history.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: decision === 'approved' ? 'Approve' : 'Reject',
          style: decision === 'rejected' ? 'destructive' : 'default',
          onPress: async () => {
            setRespondingTo(String(promotion.id));
            try {
              await decideAdminPromotion(promotion.id, decision, remarks.trim() || null);
              notify(`Promotion ${decision}.`, decision === 'approved' ? 'success' : 'warning');
              const refreshed = await fetchModule(modulePath, selectedStudentId);
              setItems(getItems(refreshed));
            } catch (err) {
              notify(err.message, 'error');
            } finally {
              setRespondingTo('');
            }
          },
        },
      ],
    );
  };

  const decidePromotion = (promotion, decision) => {
    Alert.alert(
      `${decision === 'approved' ? 'Approve' : 'Decline'} promotion?`,
      'Your response will be recorded for the academy. The promotion still requires academy review.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: decision === 'approved' ? 'Approve' : 'Decline',
          style: decision === 'rejected' ? 'destructive' : 'default',
          onPress: async () => {
            setRespondingTo(String(promotion.id));
            setFormMessage('');
            try {
              await decidePromotionAsFamily(promotion.id, decision);
              setFormMessage('');
              notify('Your promotion response was sent to the academy.', 'success');
              const refreshed = await fetchModule(modulePath, selectedStudentId);
              setItems(getItems(refreshed));
            } catch (err) {
              setFormMessage('');
              notify(err.message, 'error');
            } finally {
              setRespondingTo('');
            }
          },
        },
      ],
    );
  };

  const saveCoachModule = async () => {
    if (slug === 'promotions') {
      const errors = validatePromotionForm();
      setPromotionErrors(errors);
      if (Object.keys(errors).length) {
        setFormMessage('Review the highlighted promotion form fields.');
        return;
      }
    }
    if (!selectedBatch) {
      setFormMessage('Select one of your assigned batches.');
      return;
    }
    if (!selectedAssessmentStudent && slug !== 'training' && slug !== 'tournaments' && !(slug === 'diet' && dietForBatch)) {
      setFormMessage('Select an assigned student.');
      return;
    }
    setSaving(true);
    setFormMessage('');
    try {
      let result;
      if (slug === 'diet') {
        const weights = [dietMinWeight, dietMaxWeight].map((value) => value ? Number(value) : null);
        const heights = [dietMinHeight, dietMaxHeight].map((value) => value ? Number(value) : null);
        if (weights.some((value) => value !== null && (!Number.isFinite(value) || value < 0))
          || heights.some((value) => value !== null && (!Number.isFinite(value) || value < 0))) {
          setFormMessage('Weight and height filters must be positive numbers.');
          setSaving(false);
          return;
        }
        if (weights[0] !== null && weights[1] !== null && weights[0] > weights[1]) {
          setFormMessage('Maximum weight must be greater than or equal to minimum weight.');
          setSaving(false);
          return;
        }
        if (heights[0] !== null && heights[1] !== null && heights[0] > heights[1]) {
          setFormMessage('Maximum height must be greater than or equal to minimum height.');
          setSaving(false);
          return;
        }
        result = await createDietPlan({
          batch_id: Number(selectedBatch.id),
          student_id: dietForBatch ? null : Number(selectedAssessmentStudent.id),
          category: dietCategory,
          title: entryTitle.trim(),
          description: entryDescription.trim(),
          age_group: dietAgeGroup.trim() || null,
          min_weight: dietMinWeight ? Number(dietMinWeight) : null,
          max_weight: dietMaxWeight ? Number(dietMaxWeight) : null,
          min_height: dietMinHeight ? Number(dietMinHeight) : null,
          max_height: dietMaxHeight ? Number(dietMaxHeight) : null,
        });
      } else if (slug === 'promotions') {
        const parsed = parseAssessmentScores(parameters, scores);
        const assessmentResult = await createAssessment({
          student_id: Number(selectedAssessmentStudent.id),
          batch_id: Number(selectedBatch.id),
          assessment_type: assessmentType,
          assessed_at: assessmentDate,
          scores: parsed.scores,
          remarks: remarks.trim() || null,
        });
        const assessmentId = assessmentResult?.data?.id || assessmentResult?.id;
        if (!assessmentId) throw new Error('The assessment was saved without a record ID.');
        result = await requestPromotionReview(
          selectedAssessmentStudent.id,
          remarks.trim() || null,
          recommendation,
          assessmentId,
        );
        const promotion = result?.data || result;
        setPromotionCriteria(promotion?.criterion_results || null);
      } else if (slug === 'training') {
        if (trainingMode === 'session') {
          const startsAt = `${sessionDate}T${sessionStartTime}:00`;
          const endsAt = `${sessionDate}T${sessionEndTime}:00`;
          if (!sessionTitle.trim() || !sessionVenue.trim() || !sessionObjective.trim()
            || !sessionWarmup.trim() || !sessionMain.trim() || !sessionSkills.trim()
            || !sessionFitness.trim() || !sessionEquipment.trim()) {
            setFormMessage('Complete the session title, location, objective, warm-up, main activities, skills, fitness, and equipment fields.');
            setSaving(false);
            return;
          }
          if (Number.isNaN(Date.parse(startsAt)) || Number.isNaN(Date.parse(endsAt)) || Date.parse(endsAt) <= Date.parse(startsAt)) {
            setFormMessage('End time must be after the session start time.');
            setSaving(false);
            return;
          }
          const weekday = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(`${sessionDate}T12:00:00`).getDay()];
          result = await createTrainingSession({
            branch_id: Number(selectedBatch.branch_id),
            sport_id: Number(selectedBatch.sport_id),
            course_id: Number(selectedBatch.course_id),
            batch_id: Number(selectedBatch.id),
            title: sessionTitle.trim(),
            venue: sessionVenue.trim(),
            weekday,
            starts_at: startsAt,
            ends_at: endsAt,
            objective: sessionObjective.trim(),
            warmup_activities: sessionWarmup.trim(),
            main_training_activities: sessionMain.trim(),
            skills_practised: sessionSkills.trim(),
            fitness_activities: sessionFitness.trim(),
            equipment_required: sessionEquipment.trim(),
            coach_remarks: sessionRemarks.trim() || null,
          });
        } else {
          result = await createTrainingContent({
            category: trainingCategory,
            title: entryTitle.trim(),
            description: entryDescription.trim(),
            status: 'published',
            targets: [
              { role: 'parent', batch_id: Number(selectedBatch.id) },
              { role: 'student', batch_id: Number(selectedBatch.id) },
            ],
          });
        }
      } else if (slug === 'tournaments') {
        if (!entryTitle.trim() || !tournamentLevel.trim() || !startsOn) {
          setFormMessage('Enter the tournament name, level, and start date.');
          setSaving(false);
          return;
        }
        if (endsOn && Date.parse(endsOn) < Date.parse(startsOn)) {
          setFormMessage('Tournament end date cannot be before the start date.');
          setSaving(false);
          return;
        }
        if (participationFee && (!Number.isFinite(Number(participationFee)) || Number(participationFee) < 0)) {
          setFormMessage('Participation fee must be zero or a positive number.');
          setSaving(false);
          return;
        }
        result = await createTournament({
          name: entryTitle.trim(),
          sport_id: Number(selectedBatch.sport_id),
          branch_id: Number(selectedBatch.branch_id),
          level: tournamentLevel.trim(),
          category: tournamentCategory.trim() || null,
          organizing_authority: organizingAuthority.trim() || null,
          starts_on: startsOn,
          ends_on: endsOn || null,
          location: tournamentLocation.trim() || null,
          city: tournamentCity.trim() || null,
          reporting_at: reportingAt || null,
          competition_schedule: competitionSchedule.trim() || null,
          eligibility_criteria: eligibilityCriteria.trim() || null,
          age_category: ageCategory.trim() || null,
          weight_category: weightCategory.trim() || null,
          registration_deadline: registrationDeadline || null,
          participation_fee: participationFee ? Number(participationFee) : null,
          details: entryDescription.trim() || null,
          rules_and_instructions: rulesAndInstructions.trim() || null,
          required_documents: requiredDocuments.trim() || null,
          coach_remarks: coachRemarks.trim() || null,
        });
      }
      setFormMessage('');
      notify(result?.message || 'Saved successfully.', 'success');
      setEntryTitle('');
      setEntryDescription('');
      setRemarks('');
      setPromotionErrors({});
      setSessionTitle('');
      setSessionVenue('');
      setSessionObjective('');
      setSessionWarmup('');
      setSessionMain('');
      setSessionSkills('');
      setSessionFitness('');
      setSessionEquipment('');
      setSessionRemarks('');
      setScheduleStatus('scheduled');
      setClassType('Regular');
      setTournamentCategory('');
      setOrganizingAuthority('');
      setTournamentLocation('');
      setTournamentCity('');
      setReportingAt('');
      setCompetitionSchedule('');
      setEligibilityCriteria('');
      setAgeCategory('');
      setWeightCategory('');
      setRegistrationDeadline('');
      setParticipationFee('');
      setRulesAndInstructions('');
      setRequiredDocuments('');
      setCoachRemarks('');
      await load();
    } catch (err) {
      setFormMessage('');
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const payFee = async (fee) => {
    const amount = Number(paymentAmounts[fee.id]);
    const outstanding = Number(fee.balance ?? fee.pending_balance ?? 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      setPaymentMessage('Enter a valid positive payment amount.');
      return;
    }
    if (outstanding > 0 && amount > outstanding) {
      setPaymentMessage(`The payment amount cannot exceed the outstanding balance of ${outstanding.toFixed(2)}.`);
      return;
    }
    setPaymentBusy(String(fee.id));
    setPaymentMessage('');
    try {
      const response = await createPaymentIntent(fee.id, amount);
      const data = response?.data || response;
      const checkoutUrl = data?.checkout_url;
      if (!checkoutUrl) throw new Error('The payment provider did not return a verified checkout link.');
      await Linking.openURL(checkoutUrl);
      setPaymentMessage('Checkout opened. Your fee status will update only after the provider callback is verified.');
    } catch (requestError) {
      setPaymentMessage(requestError.message || 'Online payment could not be started.');
    } finally {
      setPaymentBusy('');
    }
  };

  const downloadReceipt = async (payment) => {
    setPaymentBusy(`receipt-${payment.id}`);
    setPaymentMessage('');
    try {
      const response = await fetchPaymentReceipt(payment.id);
      const receipt = response?.data || response;
      const paymentRecord = receipt?.payment || receipt;
      const feeRecord = paymentRecord?.fee_record || receipt?.fee_record || {};
      const student = feeRecord?.student || {};
      const lines = [
        'KIDS PRO SPORTS ACADEMY',
        'PAYMENT RECEIPT',
        `Receipt / Payment ID: ${paymentRecord?.id || payment.id}`,
        `Student: ${student?.name || 'Academy student'}`,
        `Amount: ${paymentRecord?.amount || payment.amount || '0.00'}`,
        `Payment date: ${paymentRecord?.payment_date || payment.payment_date || 'Not recorded'}`,
        `Reference: ${paymentRecord?.reference || payment.reference || 'Not provided'}`,
        `Status: ${paymentRecord?.status || payment.status || 'Recorded'}`,
      ];
      if (!FileSystem.cacheDirectory) throw new Error('Receipt storage is unavailable on this device.');
      const uri = `${FileSystem.cacheDirectory}kpsa-receipt-${payment.id}.txt`;
      await FileSystem.writeAsStringAsync(uri, lines.join('\n'), { encoding: FileSystem.EncodingType.UTF8 });
      if (!await Sharing.isAvailableAsync()) throw new Error('Sharing or receipt download is unavailable on this device.');
      await Sharing.shareAsync(uri, { mimeType: 'text/plain', dialogTitle: 'Download or share receipt' });
      setPaymentMessage('Receipt prepared. Choose a download or share destination.');
    } catch (requestError) {
      setPaymentMessage(requestError.message || 'The receipt could not be prepared.');
    } finally {
      setPaymentBusy('');
    }
  };

  const changeTrainingSchedule = async (item, status) => {
    const edit = scheduleEdits[item.id] || {};
    const reason = String(edit.reason || '').trim();
    const scheduledStart = String(edit.startsAt || '').trim().replace(' ', 'T');
    if (reason.length < 5) {
      notify('Provide a reason of at least five characters.', 'error');
      return;
    }
    if (status === 'rescheduled' && (!scheduledStart || Number.isNaN(Date.parse(scheduledStart)))) {
      notify('Enter a valid future date and time using YYYY-MM-DD HH:mm.', 'error');
      return;
    }

    setRespondingTo(String(item.id));
    try {
      let occurrenceId = item.occurrence_id;
      if (!occurrenceId) {
        const created = await ensureTrainingOccurrence(item.id);
        const occurrence = created?.data?.data || created?.data || created;
        occurrenceId = occurrence.id;
      }

      const payload = { status, reason };
      if (status === 'rescheduled') {
        payload.scheduled_start = scheduledStart;
        if (String(edit.venue || '').trim()) payload.venue = String(edit.venue).trim();
      }
      const result = await updateTrainingOccurrence(occurrenceId, payload);
      const occurrence = result?.data?.data || result?.data || result;
      setItems((current) => current.map((schedule) => (
        String(schedule.id) === String(item.id)
          ? {
              ...schedule,
              occurrence_id: occurrence.id,
              occurrence_status: occurrence.status,
              occurrence_starts_at: occurrence.scheduled_start,
              occurrence_ends_at: occurrence.scheduled_end,
              occurrence_venue: occurrence.venue,
              occurrence_reason: occurrence.status_reason,
              occurrence_summary: occurrence.summary,
              occurrence_next_focus: occurrence.next_focus,
            }
          : schedule
      )));
      setScheduleEdits((current) => ({ ...current, [item.id]: {} }));
      notify(status === 'cancelled' ? 'Session cancelled.' : 'Session rescheduled.', 'success');
    } catch (requestError) {
      notify(requestError.message || `Could not ${status === 'cancelled' ? 'cancel' : 'reschedule'} this session.`, 'error');
    } finally {
      setRespondingTo('');
    }
  };

  const confirmSessionCancellation = (item) => {
    Alert.alert('Cancel this session?', 'Attendance will be disabled for this session. The reason will be recorded.', [
      { text: 'Keep session', style: 'cancel' },
      { text: 'Cancel session', style: 'destructive', onPress: () => changeTrainingSchedule(item, 'cancelled') },
    ]);
  };

  useFocusEffect(useCallback(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]));

  return (
    <Page>
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back to previous screen" style={styles.back}><Text style={{ color: colors.cyan, fontSize: 12, fontWeight: '800' }}>‹  BACK</Text></Pressable>
      <ScreenHeader
        eyebrow={info.eyebrow}
        title={info.title}
        subtitle={user?.role === 'parent'
          ? `${info.description} Records are loaded from the academy website.`
          : info.description}
      />
      {slug === 'notifications' && items.some((item) => !item.read_at) ? (
        <Pressable accessibilityRole="button" disabled={respondingTo === 'all'} onPress={markAllRead} style={[styles.submitButton, { backgroundColor: colors.surfaceRaised, opacity: respondingTo === 'all' ? 0.6 : 1 }]}>
          <Text style={{ color: colors.cyan, fontSize: 10, fontWeight: '900' }}>{respondingTo === 'all' ? 'UPDATING…' : 'MARK ALL AS READ'}</Text>
        </Pressable>
      ) : null}

      {!apiConfig.isConfigured ? (
        <Card style={styles.empty}>
          <View style={[styles.icon, { backgroundColor: colors.surfaceRaised }]}><Text style={{ color: colors.accent, fontSize: 20 }}>◈</Text></View>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>Connect the academy server</Text>
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>This module loads records from the academy API. No permanent sample or mock records are used in the app.</Text>
          <Text style={[styles.endpoint, { color: colors.cyan }]}>{info.path}</Text>
        </Card>
      ) : null}

      {user?.role === 'coach' && slug === 'performance' && apiConfig.isConfigured ? (
        <Card style={styles.form}>
          <Label color={colors.accent}>NEW ASSESSMENT</Label>
          <Text style={[styles.recordDescription, { color: colors.textMuted }]}>Use the academy’s active assessment criteria. Saving records the result for the website and linked family dashboards.</Text>
          <Label>ASSIGNED BATCH</Label>
          <View style={styles.chips}>
            {batches.map((batch) => {
              const active = String(batch.id) === batchId;
              return <Pressable key={batch.id} onPress={() => { setBatchId(String(batch.id)); setAssessmentStudentId(String(batch.students?.[0]?.id || '')); setPromotionErrors({}); }} style={[styles.chip, { backgroundColor: active ? colors.accent : colors.surfaceRaised, borderColor: active ? colors.accent : colors.border }]}><Text style={{ color: active ? colors.accentText : colors.text, fontSize: 10, fontWeight: '800' }}>{batch.name}</Text></Pressable>;
            })}
          </View>
          {promotionErrors.batch ? <Text accessibilityRole="alert" style={[styles.fieldError, { color: colors.dangerText }]}>{promotionErrors.batch}</Text> : null}
          <Label>STUDENT</Label>
          <View style={styles.chips}>
            {selectedStudents.map((student) => {
              const active = String(student.id) === String(selectedAssessmentStudent?.id);
              return <Pressable key={student.id} onPress={() => { setAssessmentStudentId(String(student.id)); clearPromotionError('student'); }} style={[styles.chip, { backgroundColor: active ? colors.surfaceRaised : colors.surface, borderColor: active ? colors.cyan : colors.border }]}><Text style={{ color: active ? colors.cyan : colors.text, fontSize: 10, fontWeight: '800' }}>{student.name}</Text></Pressable>;
            })}
          </View>
          {promotionErrors.student ? <Text accessibilityRole="alert" style={[styles.fieldError, { color: colors.dangerText }]}>{promotionErrors.student}</Text> : null}
          <Label>ASSESSMENT TYPE</Label>
          <View style={styles.chips}>
            {['weekly', 'monthly', 'final', 'practical', 'match'].map((type) => {
              const active = assessmentType === type;
              return <Pressable key={type} onPress={() => setAssessmentType(type)} style={[styles.chip, { backgroundColor: active ? colors.accent : colors.surfaceRaised, borderColor: active ? colors.accent : colors.border }]}><Text style={{ color: active ? colors.accentText : colors.text, fontSize: 10, fontWeight: '800', textTransform: 'capitalize' }}>{type}</Text></Pressable>;
            })}
          </View>
          {parameters.map((parameter) => (
            <View key={parameter.code} style={styles.scoreField}>
              <Label>{parameter.label} · MAX {parameter.maximum_score}</Label>
              <TextInput value={scores[parameter.code] || ''} onChangeText={(value) => setScores((current) => ({ ...current, [parameter.code]: value }))} keyboardType="decimal-pad" placeholder="Enter score" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel={`${parameter.label} score`} />
            </View>
          ))}
          <TextInput value={remarks} onChangeText={setRemarks} multiline placeholder="Coach remarks and improvement guidance" placeholderTextColor={colors.textMuted} style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Assessment remarks" />
          {formMessage ? <Text accessibilityRole="alert" style={[styles.formMessage, { color: formMessage.includes('saved') ? colors.successText : colors.warningText }]}>{formMessage}</Text> : null}
          <Pressable onPress={saveAssessment} disabled={saving || loading} style={[styles.submitButton, { backgroundColor: colors.accent, opacity: saving ? 0.6 : 1 }]}>
            <Text style={{ color: colors.accentText, fontSize: 12, fontWeight: '900' }}>{saving ? 'SAVING…' : 'SAVE ASSESSMENT'}</Text>
          </Pressable>
        </Card>
      ) : null}

      {user?.role === 'coach' && ['diet', 'promotions', 'training', 'tournaments'].includes(String(slug)) && apiConfig.isConfigured ? (
        <Card style={styles.form}>
          <Label color={colors.accent}>
            {slug === 'diet' ? 'ASSIGN DIET / FITNESS PLAN' : slug === 'promotions' ? 'REQUEST PROMOTION REVIEW' : slug === 'training' ? 'PUBLISH BATCH CONTENT' : 'CREATE TOURNAMENT'}
          </Label>
          <Label>ASSIGNED BATCH</Label>
          <View style={styles.chips}>
            {batches.map((batch) => {
              const active = String(batch.id) === batchId;
              return <Pressable key={batch.id} onPress={() => { setBatchId(String(batch.id)); setAssessmentStudentId(String(batch.students?.[0]?.id || '')); }} style={[styles.chip, { backgroundColor: active ? colors.accent : colors.surfaceRaised, borderColor: active ? colors.accent : colors.border }]}><Text style={{ color: active ? colors.accentText : colors.text, fontSize: 10, fontWeight: '800' }}>{batch.name}</Text></Pressable>;
            })}
          </View>
          {slug === 'promotions' || slug === 'diet' ? (
            <>
              {slug === 'diet' ? (
                <View style={styles.chips}>
                  <Pressable onPress={() => setDietForBatch(true)} style={[styles.chip, { backgroundColor: dietForBatch ? colors.surfaceRaised : colors.surface, borderColor: dietForBatch ? colors.cyan : colors.border }]}><Text style={{ color: dietForBatch ? colors.cyan : colors.text, fontSize: 10, fontWeight: '800' }}>ENTIRE BATCH</Text></Pressable>
                  <Pressable onPress={() => setDietForBatch(false)} style={[styles.chip, { backgroundColor: !dietForBatch ? colors.surfaceRaised : colors.surface, borderColor: !dietForBatch ? colors.cyan : colors.border }]}><Text style={{ color: !dietForBatch ? colors.cyan : colors.text, fontSize: 10, fontWeight: '800' }}>ONE STUDENT</Text></Pressable>
                </View>
              ) : null}
              {(slug === 'promotions' || !dietForBatch) ? (
                <>
                  <Label>STUDENT</Label>
                  <View style={styles.chips}>
                    {selectedStudents.map((student) => {
                      const active = String(student.id) === String(selectedAssessmentStudent?.id);
                      return <Pressable key={student.id} onPress={() => setAssessmentStudentId(String(student.id))} style={[styles.chip, { backgroundColor: active ? colors.surfaceRaised : colors.surface, borderColor: active ? colors.cyan : colors.border }]}><Text style={{ color: active ? colors.cyan : colors.text, fontSize: 10, fontWeight: '800' }}>{student.name}</Text></Pressable>;
                    })}
                  </View>
                </>
              ) : null}
            </>
          ) : null}
          {slug === 'diet' ? (
            <>
              <Label>PLAN CATEGORY</Label>
              <View style={styles.chips}>
                {['guidance', 'diet_chart', 'fitness_diet', 'energy_diet', 'strength_diet', 'breakfast', 'lunch', 'dinner', 'snack'].map((category) => {
                  const active = dietCategory === category;
                  return <Pressable key={category} onPress={() => setDietCategory(category)} style={[styles.chip, { backgroundColor: active ? colors.accent : colors.surfaceRaised, borderColor: active ? colors.accent : colors.border }]}><Text style={{ color: active ? colors.accentText : colors.text, fontSize: 10, fontWeight: '800' }}>{category.replace(/_/g, ' ')}</Text></Pressable>;
                })}
              </View>
              <TextInput value={entryTitle} onChangeText={setEntryTitle} placeholder="Plan title" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Diet plan title" />
              <TextInput value={entryDescription} onChangeText={setEntryDescription} multiline placeholder="Diet and fitness guidance" placeholderTextColor={colors.textMuted} style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Diet plan details" />
              <Label>AGE / WEIGHT / HEIGHT FILTERS</Label>
              <TextInput value={dietAgeGroup} onChangeText={setDietAgeGroup} placeholder="Age group (for example: 10–12)" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Diet age group" />
              <View style={styles.chips}>
                <TextInput value={dietMinWeight} onChangeText={setDietMinWeight} keyboardType="decimal-pad" placeholder="Min weight kg" placeholderTextColor={colors.textMuted} style={[styles.input, styles.rangeInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Minimum weight in kilograms" />
                <TextInput value={dietMaxWeight} onChangeText={setDietMaxWeight} keyboardType="decimal-pad" placeholder="Max weight kg" placeholderTextColor={colors.textMuted} style={[styles.input, styles.rangeInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Maximum weight in kilograms" />
              </View>
              <View style={styles.chips}>
                <TextInput value={dietMinHeight} onChangeText={setDietMinHeight} keyboardType="decimal-pad" placeholder="Min height cm" placeholderTextColor={colors.textMuted} style={[styles.input, styles.rangeInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Minimum height in centimeters" />
                <TextInput value={dietMaxHeight} onChangeText={setDietMaxHeight} keyboardType="decimal-pad" placeholder="Max height cm" placeholderTextColor={colors.textMuted} style={[styles.input, styles.rangeInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Maximum height in centimeters" />
              </View>
            </>
          ) : null}
          {slug === 'promotions' ? (
            <>
              <Text style={[styles.recordDescription, { color: colors.textMuted }]}>Update the student’s assessment details first. The academy will calculate promotion eligibility from the saved attendance, selected assessment, and configured promotion rules.</Text>
              {promotionRule ? (
                <View style={[styles.criteriaPanel, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
                  <Label>CONFIGURED PROMOTION CRITERIA</Label>
                  <Text style={[styles.recordDescription, { color: colors.text }]}>
                    Attendance minimum: {promotionRule.minimum_attendance ?? '—'}% · Training duration: {promotionRule.minimum_duration_days ?? '—'} days
                  </Text>
                  <Text style={[styles.recordDescription, { color: colors.textMuted }]}>
                    Skill: {promotionRule.minimum_skill_assessment ?? promotionRule.minimum_assessment ?? '—'}% · Fitness: {promotionRule.minimum_physical_fitness ?? '—'}% · Performance: {promotionRule.minimum_performance ?? promotionRule.minimum_assessment ?? '—'}% · Discipline: {promotionRule.minimum_discipline ?? '—'}%
                  </Text>
                </View>
              ) : (
                <Text style={[styles.recordDescription, { color: colors.warningText }]}>No active promotion rule was returned for this current course. The server will still verify setup before saving.</Text>
              )}
              <Label>ASSESSMENT TYPE</Label>
              <View style={styles.chips}>
                {['weekly', 'monthly', 'final', 'practical', 'match'].map((type) => {
                  const active = assessmentType === type;
                  return (
                    <Pressable key={type} onPress={() => { setAssessmentType(type); clearPromotionError('assessmentType'); }} style={[styles.chip, { backgroundColor: active ? colors.accent : colors.surfaceRaised, borderColor: active ? colors.accent : colors.border }]}>
                      <Text style={{ color: active ? colors.accentText : colors.text, fontSize: 10, fontWeight: '800', textTransform: 'capitalize' }}>{type}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {promotionErrors.assessmentType ? <Text accessibilityRole="alert" style={[styles.fieldError, { color: colors.dangerText }]}>{promotionErrors.assessmentType}</Text> : null}
              <DateTimeField
                label="Assessment date"
                value={assessmentDate}
                onChange={(date) => { setAssessmentDate(date); clearPromotionError('assessmentDate'); }}
                maximumDate={new Date()}
                error={promotionErrors.assessmentDate}
              />
              <Label>PROMOTION ASSESSMENT SCORES</Label>
              {promotionErrors.parameters ? <Text accessibilityRole="alert" style={[styles.fieldError, { color: colors.dangerText }]}>{promotionErrors.parameters}</Text> : null}
              {parameters.map((parameter) => (
                <View key={parameter.code} style={styles.scoreField}>
                  <Label>{parameter.label} · MAX {parameter.maximum_score}</Label>
                  <TextInput
                    value={scores[parameter.code] || ''}
                    onChangeText={(value) => { setScores((current) => ({ ...current, [parameter.code]: value })); clearPromotionError(`score.${parameter.code}`); }}
                    keyboardType="decimal-pad"
                    placeholder="Enter score"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]}
                    accessibilityLabel={`${parameter.label} promotion score`}
                  />
                  {promotionErrors[`score.${parameter.code}`] ? <Text accessibilityRole="alert" style={[styles.fieldError, { color: colors.dangerText }]}>{promotionErrors[`score.${parameter.code}`]}</Text> : null}
                </View>
              ))}
              <Label>COACH DECISION</Label>
              <View style={styles.chips}>
                {[['recommend', 'RECOMMEND'], ['reassessment', 'REASSESSMENT']].map(([value, label]) => (
                  <Pressable key={value} onPress={() => { setRecommendation(value); clearPromotionError('recommendation'); }} style={[styles.chip, { backgroundColor: recommendation === value ? colors.accent : colors.surfaceRaised, borderColor: recommendation === value ? colors.accent : colors.border }]}>
                    <Text style={{ color: recommendation === value ? colors.accentText : colors.text, fontSize: 10, fontWeight: '800' }}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              {promotionErrors.recommendation ? <Text accessibilityRole="alert" style={[styles.fieldError, { color: colors.dangerText }]}>{promotionErrors.recommendation}</Text> : null}
              <TextInput
                value={remarks}
                onChangeText={(value) => { setRemarks(value); clearPromotionError('remarks'); }}
                multiline
                maxLength={5000}
                placeholder="Coach recommendation or guidance"
                placeholderTextColor={colors.textMuted}
                style={[styles.remarks, { color: colors.text, borderColor: promotionErrors.remarks ? colors.danger : colors.border, backgroundColor: colors.input }]}
                accessibilityLabel="Promotion recommendation"
                accessibilityHint={promotionErrors.remarks || undefined}
              />
              {promotionErrors.remarks ? <Text accessibilityRole="alert" style={[styles.fieldError, { color: colors.dangerText }]}>{promotionErrors.remarks}</Text> : null}
              {promotionCriteria ? (
                <View style={[styles.criteriaPanel, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
                  <Label>ELIGIBILITY SNAPSHOT</Label>
                  {Object.entries(promotionCriteria).map(([key, criterion]) => (
                    <View key={key} style={styles.criteriaRow}>
                      <Text style={[styles.recordDescription, { color: colors.text }]}>{criterion.name || key}</Text>
                      <Text style={[styles.recordDescription, { color: criterion.status === 'met' ? colors.successText : criterion.status === 'pending' ? colors.warningText : colors.dangerText }]}>{String(criterion.status || 'pending').toUpperCase()}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </>
          ) : null}
          {slug === 'training' ? (
            <>
              <Label>TRAINING MODE</Label>
              <View style={styles.chips}>
                {[
                  ['session', 'Standard session'],
                  ['content', 'Training content'],
                ].map(([value, label]) => {
                  const active = trainingMode === value;
                  return (
                    <Pressable key={value} onPress={() => setTrainingMode(value)} style={[styles.chip, { backgroundColor: active ? colors.accent : colors.surfaceRaised, borderColor: active ? colors.accent : colors.border }]}>
                      <Text style={{ color: active ? colors.accentText : colors.text, fontSize: 10, fontWeight: '800' }}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {trainingMode === 'session' ? (
                <>
                  <Text style={[styles.recordDescription, { color: colors.textMuted }]}>Create a structured scheduled session for this assigned batch. The coach account is added automatically.</Text>
                  <Text style={[styles.recordDescription, { color: colors.cyan }]}>
                    Coach: {user?.name || 'Signed-in coach'} · Sport: {selectedBatch?.sport?.name || selectedBatch?.sport_name || 'Selected sport'} · Branch: {selectedBatch?.branch?.name || selectedBatch?.branch_name || 'Selected branch'} · Batch: {selectedBatch?.name || 'Selected batch'}
                  </Text>
                  <Label>SCHEDULE STATUS</Label>
                  <View style={styles.chips}>
                    {['scheduled', 'rescheduled', 'cancelled', 'holiday'].map((status) => {
                      const active = scheduleStatus === status;
                      return (
                        <Pressable key={status} onPress={() => setScheduleStatus(status)} style={[styles.chip, { backgroundColor: active ? colors.accent : colors.surfaceRaised, borderColor: active ? colors.accent : colors.border }]}>
                          <Text style={{ color: active ? colors.accentText : colors.text, fontSize: 10, fontWeight: '800' }}>{status.toUpperCase()}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <TextInput value={classType} onChangeText={setClassType} placeholder="Class type (Regular, Practice, Assessment)" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Class type" />
                  <Label>SESSION STATUS</Label>
                  <Text style={[styles.recordDescription, { color: colors.successText }]}>Scheduled</Text>
                  <TextInput value={sessionTitle} onChangeText={setSessionTitle} placeholder="Session title" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Session title" />
                  <DateTimeField label="Session date" value={sessionDate} onChange={setSessionDate} minimumDate={new Date()} />
                  <View style={styles.chips}>
                    <DateTimeField label="Start time" mode="time" value={sessionStartTime} onChange={setSessionStartTime} />
                    <DateTimeField label="End time" mode="time" value={sessionEndTime} onChange={setSessionEndTime} />
                  </View>
                  <TextInput value={sessionVenue} onChangeText={setSessionVenue} placeholder="Training location" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Training location" />
                  <TextInput value={sessionObjective} onChangeText={setSessionObjective} multiline placeholder="Training objective" placeholderTextColor={colors.textMuted} style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Training objective" />
                  <TextInput value={sessionWarmup} onChangeText={setSessionWarmup} multiline placeholder="Warm-up activities" placeholderTextColor={colors.textMuted} style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Warm-up activities" />
                  <TextInput value={sessionMain} onChangeText={setSessionMain} multiline placeholder="Main training activities" placeholderTextColor={colors.textMuted} style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Main training activities" />
                  <TextInput value={sessionSkills} onChangeText={setSessionSkills} multiline placeholder="Skills practised" placeholderTextColor={colors.textMuted} style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Skills practised" />
                  <TextInput value={sessionFitness} onChangeText={setSessionFitness} multiline placeholder="Fitness activities" placeholderTextColor={colors.textMuted} style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Fitness activities" />
                  <TextInput value={sessionEquipment} onChangeText={setSessionEquipment} multiline placeholder="Equipment required" placeholderTextColor={colors.textMuted} style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Equipment required" />
                  <TextInput value={sessionRemarks} onChangeText={setSessionRemarks} multiline placeholder="Coach remarks (optional)" placeholderTextColor={colors.textMuted} style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Coach remarks" />
                </>
              ) : (
                <>
                  <Text style={[styles.recordDescription, { color: colors.textMuted }]}>Publishes text-based training guidance to the selected batch. File and video upload is not enabled here because the existing media endpoint exposes public file URLs.</Text>
                  <View style={styles.chips}>
                    {['training_content', 'daily_activity', 'practice_plan', 'sports_tip'].map((category) => {
                      const active = trainingCategory === category;
                      return <Pressable key={category} onPress={() => setTrainingCategory(category)} style={[styles.chip, { backgroundColor: active ? colors.accent : colors.surfaceRaised, borderColor: active ? colors.accent : colors.border }]}><Text style={{ color: active ? colors.accentText : colors.text, fontSize: 10, fontWeight: '800' }}>{category.replace(/_/g, ' ')}</Text></Pressable>;
                    })}
                  </View>
                  <TextInput value={entryTitle} onChangeText={setEntryTitle} placeholder="Training content title" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Training content title" />
                  <TextInput value={entryDescription} onChangeText={setEntryDescription} multiline placeholder="Practice instructions or weekly plan" placeholderTextColor={colors.textMuted} style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Training content details" />
                </>
              )}
            </>
          ) : null}
          {slug === 'tournaments' ? (
            <>
              <Label>STUDENT TO ADD</Label>
              <View style={styles.chips}>
                {selectedStudents.map((student) => {
                  const active = String(student.id) === String(selectedAssessmentStudent?.id);
                  return <Pressable key={student.id} onPress={() => setAssessmentStudentId(String(student.id))} style={[styles.chip, { backgroundColor: active ? colors.surfaceRaised : colors.surface, borderColor: active ? colors.cyan : colors.border }]}><Text style={{ color: active ? colors.cyan : colors.text, fontSize: 10, fontWeight: '800' }}>{student.name}</Text></Pressable>;
                })}
              </View>
              <TextInput value={entryTitle} onChangeText={setEntryTitle} placeholder="Tournament name" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Tournament name" />
              <Label>TOURNAMENT LEVEL</Label>
              <View style={styles.chips}>
                {['district', 'state', 'national'].map((level) => {
                  const active = tournamentLevel === level;
                  return <Pressable key={level} onPress={() => setTournamentLevel(level)} style={[styles.chip, { backgroundColor: active ? colors.accent : colors.surfaceRaised, borderColor: active ? colors.accent : colors.border }]}><Text style={{ color: active ? colors.accentText : colors.text, fontSize: 10, fontWeight: '800' }}>{level.toUpperCase()}</Text></Pressable>;
                })}
              </View>
              <TextInput value={tournamentCategory} onChangeText={setTournamentCategory} placeholder="Tournament category" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Tournament category" />
              <TextInput value={organizingAuthority} onChangeText={setOrganizingAuthority} placeholder="Organizing authority" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Organizing authority" />
              <TextInput value={tournamentLocation} onChangeText={setTournamentLocation} placeholder="Venue" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Tournament venue" />
              <TextInput value={tournamentCity} onChangeText={setTournamentCity} placeholder="City" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Tournament city" />
              <DateTimeField label="Tournament start date" value={startsOn} onChange={setStartsOn} minimumDate={new Date()} />
              <DateTimeField label="Tournament end date" value={endsOn} onChange={setEndsOn} minimumDate={startsOn ? new Date(`${startsOn}T12:00:00`) : new Date()} />
              <DateTimeField label="Reporting date" value={reportingAt.slice(0, 10)} onChange={(date) => setReportingAt(`${date} ${reportingAt.slice(11, 16) || '12:00'}`)} minimumDate={new Date()} />
              <DateTimeField label="Reporting time" mode="time" value={reportingAt.slice(11, 16)} onChange={(time) => setReportingAt(`${reportingAt.slice(0, 10) || startsOn} ${time}`)} />
              <DateTimeField label="Registration deadline" value={registrationDeadline} onChange={setRegistrationDeadline} maximumDate={startsOn ? new Date(`${startsOn}T12:00:00`) : undefined} />
              <TextInput value={participationFee} onChangeText={setParticipationFee} keyboardType="decimal-pad" placeholder="Participation fee (optional)" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Participation fee" />
              <TextInput value={ageCategory} onChangeText={setAgeCategory} placeholder="Age category" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Age category" />
              <TextInput value={weightCategory} onChangeText={setWeightCategory} placeholder="Weight category (if applicable)" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Weight category" />
              <TextInput value={eligibilityCriteria} onChangeText={setEligibilityCriteria} multiline placeholder="Eligibility criteria" placeholderTextColor={colors.textMuted} style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Eligibility criteria" />
              <TextInput value={competitionSchedule} onChangeText={setCompetitionSchedule} multiline placeholder="Competition schedule" placeholderTextColor={colors.textMuted} style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Competition schedule" />
              <TextInput value={rulesAndInstructions} onChangeText={setRulesAndInstructions} multiline placeholder="Rules and instructions" placeholderTextColor={colors.textMuted} style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Rules and instructions" />
              <TextInput value={requiredDocuments} onChangeText={setRequiredDocuments} multiline placeholder="Required documents" placeholderTextColor={colors.textMuted} style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Required documents" />
              <TextInput value={entryDescription} onChangeText={setEntryDescription} multiline placeholder="Tournament description" placeholderTextColor={colors.textMuted} style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Tournament description" />
              <TextInput value={coachRemarks} onChangeText={setCoachRemarks} multiline placeholder="Coach remarks (optional)" placeholderTextColor={colors.textMuted} style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Coach remarks" />
            </>
          ) : null}
          {formMessage ? <Text accessibilityRole="alert" style={[styles.formMessage, { color: formMessage.includes('success') || formMessage.includes('recorded') || formMessage.includes('published') || formMessage.includes('created') ? colors.successText : colors.warningText }]}>{formMessage}</Text> : null}
          <Pressable onPress={saveCoachModule} disabled={saving || loading} style={[styles.submitButton, { backgroundColor: colors.accent, opacity: saving ? 0.6 : 1 }]}>
            <Text style={{ color: colors.accentText, fontSize: 12, fontWeight: '900' }}>
              {saving
                ? 'SAVING…'
                : slug === 'promotions'
                  ? 'SAVE ASSESSMENT & REQUEST REVIEW'
                  : 'SUBMIT'}
            </Text>
          </Pressable>
        </Card>
      ) : null}

      {apiConfig.isConfigured && loading ? <ActivityIndicator color={colors.accent} style={{ padding: 28 }} /> : null}
      {apiConfig.isConfigured && error ? (
        <Card style={styles.empty}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>Couldn’t load {info.title.toLowerCase()}</Text>
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>{error}</Text>
          <Pressable onPress={load}><Text style={[styles.endpoint, { color: colors.cyan }]}>TRY AGAIN</Text></Pressable>
        </Card>
      ) : null}
      {apiConfig.isConfigured && !loading && !error && !items.length ? (
        <Card style={styles.empty}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>Nothing to show yet</Text>
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>No {info.title.toLowerCase()} records were returned for your account.</Text>
        </Card>
      ) : null}
      {slug === 'promotions' && !loading && !error && items.length ? (
        <>
          <View style={styles.promotionSummary}>
            <StatCard label="PENDING" value={promotionCounts.pending} note="Needs review" accent={colors.warning} />
            <StatCard label="APPROVED" value={promotionCounts.approved} note="Completed" accent={colors.success} />
            <StatCard label="REASSESS" value={promotionCounts.reassessment} note="Scheduled" accent={colors.cyan} />
          </View>
          <View style={styles.promotionFilters}>
            {[
              ['all', 'All'],
              ['pending_coach_recommendation', 'Coach review'],
              ['pending_parent_approval', 'Parent'],
              ['pending_admin_approval', 'Management'],
              ['approved', 'Approved'],
              ['rejected', 'Rejected'],
              ['reassessment_required', 'Reassessment'],
              ['not_eligible', 'Not eligible'],
            ].map(([value, label]) => {
              const active = promotionStatusFilter === value;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  key={value}
                  onPress={() => setPromotionStatusFilter(value)}
                  style={[styles.chip, { backgroundColor: active ? colors.accent : colors.surfaceRaised, borderColor: active ? colors.accent : colors.border }]}
                >
                  <Text style={{ color: active ? colors.accentText : colors.text, fontSize: 10, fontWeight: '800' }}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          {!promotionItems.length ? (
            <Card style={styles.empty}>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No promotions in this status</Text>
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>Choose another status or show all promotion requests.</Text>
            </Card>
          ) : null}
        </>
      ) : null}
      {apiConfig.isConfigured && !loading && !error ? promotionItems.map((item, index) => {
        if (slug === 'payments') {
          const total = Number(item.total_fee || 0);
          const paid = Number(item.amount_paid || 0);
          const outstanding = Math.max(0, total - paid);
          const payments = Array.isArray(item.payments) ? item.payments : [];
          const amount = String(paymentAmounts[item.id] || (outstanding > 0 ? outstanding.toFixed(2) : ''));
          return (
            <Card key={item.id || index} style={styles.paymentCard}>
              <Text style={[styles.recordTitle, { color: colors.text }]}>{item.description || item.course?.name || 'Academy fee'}</Text>
              <Text style={[styles.recordDescription, { color: colors.textMuted }]}>Total: {total.toFixed(2)} · Paid: {paid.toFixed(2)} · Outstanding: {outstanding.toFixed(2)}</Text>
              {item.due_date ? <Text style={[styles.recordDescription, { color: colors.warningText }]}>Due: {formatDate(item.due_date)}</Text> : null}
              {outstanding > 0 ? (
                <View style={styles.paymentForm}>
                  <TextInput
                    accessibilityLabel={`Payment amount for fee ${item.id}`}
                    keyboardType="decimal-pad"
                    onChangeText={(value) => setPaymentAmounts((current) => ({ ...current, [item.id]: value }))}
                    placeholder="Payment amount"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]}
                    value={amount}
                  />
                  <Pressable
                    accessibilityRole="button"
                    disabled={paymentBusy === String(item.id)}
                    onPress={() => payFee({ ...item, balance: outstanding })}
                    style={[styles.submitButton, { backgroundColor: colors.accent, opacity: paymentBusy === String(item.id) ? 0.6 : 1 }]}
                  >
                    <Text style={{ color: colors.accentText, fontSize: 11, fontWeight: '900' }}>{paymentBusy === String(item.id) ? 'STARTING…' : 'PAY ONLINE'}</Text>
                  </Pressable>
                </View>
              ) : (
                <Text style={[styles.recordDescription, { color: colors.successText }]}>This fee is fully paid.</Text>
              )}
              <Label>PAYMENT HISTORY</Label>
              {payments.length ? payments.map((payment) => (
                <View key={payment.id} style={[styles.paymentHistoryRow, { borderTopColor: colors.border }]}>
                  <View style={styles.paymentHistoryCopy}>
                    <Text style={[styles.recordDescription, { color: colors.text }]}>Payment {payment.id} · {payment.amount}</Text>
                    <Text style={[styles.recordDescription, { color: colors.textMuted }]}>{formatDate(payment.payment_date || payment.created_at)} · {payment.status || 'recorded'}</Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    disabled={paymentBusy === `receipt-${payment.id}`}
                    onPress={() => downloadReceipt(payment)}
                    style={[styles.receiptButton, { backgroundColor: colors.surfaceRaised }]}
                  >
                    <Text style={{ color: colors.cyan, fontSize: 9, fontWeight: '900' }}>{paymentBusy === `receipt-${payment.id}` ? 'PREPARING…' : 'DOWNLOAD RECEIPT'}</Text>
                  </Pressable>
                </View>
              )) : <Text style={[styles.recordDescription, { color: colors.textMuted }]}>No payment receipts have been recorded yet.</Text>}
            </Card>
          );
        }
        const title = slug === 'training'
          ? item.occurrence_venue || item.venue || item.batch_name || 'Training session'
          : slug === 'notifications'
            ? item.data?.title || item.data?.event?.replaceAll('.', ' ') || 'Academy notification'
          : item.title || item.name || item.student?.name || item.student_name || item.batch_name || info.title;
        const recordDate = item.date || item.occurrence_starts_at || item.starts_at || item.assessed_at || item.feedback_at || item.starts_on || item.meeting_date || item.created_at;
        const trainingStatus = item.occurrence_status || 'scheduled';
        const detail = slug === 'training'
          ? [recordDate ? formatDateTime(recordDate) : null, item.occurrence_venue || item.venue, trainingStatus.replace('_', ' ')].filter(Boolean).join(' · ')
          : slug === 'notifications'
            ? item.data?.message || 'An academy update is available.'
          : slug === 'tournaments'
            ? [recordDate ? formatDateTime(recordDate) : null, item.level, item.location, item.details].filter(Boolean).join(' · ')
          : item.description || item.message || item.status || (recordDate ? formatDateTime(recordDate) : 'Academy record');
        return (
          <Card key={item.id || index} style={[styles.record, slug === 'notifications' && !item.read_at ? { borderWidth: 1, borderColor: colors.accent } : null]}>
            {slug === 'notifications' ? (
              <Pressable accessibilityRole="button" onPress={() => openNotification(item)}>
                <Text style={[styles.recordTitle, { color: colors.text }]}>{title}</Text>
                <Text style={[styles.recordDescription, { color: colors.textMuted }]}>{detail}</Text>
              </Pressable>
            ) : (
              <>
                <Text style={[styles.recordTitle, { color: colors.text }]}>{title}</Text>
                <Text style={[styles.recordDescription, { color: colors.textMuted }]}>{detail}</Text>
              </>
            )}
            {slug === 'notifications' ? (
              <View style={styles.chips}>
                {!item.read_at ? <Pressable disabled={respondingTo === String(item.id)} onPress={() => updateNotification(item, 'read')} style={[styles.chip, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}><Text style={{ color: colors.cyan, fontSize: 10, fontWeight: '800' }}>MARK READ</Text></Pressable> : null}
              </View>
            ) : null}
            {slug === 'training' && item.occurrence_reason ? <Text style={[styles.recordDescription, { color: colors.warningText }]}>{item.occurrence_reason}</Text> : null}
            {slug === 'training' && item.occurrence_summary ? <Text style={[styles.recordDescription, { color: colors.text }]}>Summary: {item.occurrence_summary}</Text> : null}
            {slug === 'training' && item.occurrence_next_focus ? <Text style={[styles.recordDescription, { color: colors.text }]}>Next focus: {item.occurrence_next_focus}</Text> : null}
            {user?.role === 'coach' && slug === 'training' && ['scheduled', 'rescheduled'].includes(trainingStatus) ? (
              <>
                <DateTimeField
                  label="New session date"
                  value={(scheduleEdits[item.id]?.startsAt || '').slice(0, 10)}
                  onChange={(date) => setScheduleEdits((current) => ({
                    ...current,
                    [item.id]: {
                      ...current[item.id],
                      startsAt: `${date} ${current[item.id]?.startsAt?.slice(11, 16) || '12:00'}`,
                    },
                  }))}
                  minimumDate={new Date()}
                />
                <DateTimeField
                  label="New session time"
                  mode="time"
                  value={(scheduleEdits[item.id]?.startsAt || '').slice(11, 16)}
                  onChange={(time) => setScheduleEdits((current) => ({
                    ...current,
                    [item.id]: {
                      ...current[item.id],
                      startsAt: `${current[item.id]?.startsAt?.slice(0, 10) || getLocalDateString()} ${time}`,
                    },
                  }))}
                />
                <TextInput
                  accessibilityLabel="New session venue"
                  onChangeText={(value) => setScheduleEdits((current) => ({ ...current, [item.id]: { ...current[item.id], venue: value } }))}
                  placeholder="New venue (optional)"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]}
                  value={scheduleEdits[item.id]?.venue || ''}
                />
                <TextInput
                  accessibilityLabel="Session change reason"
                  maxLength={1000}
                  onChangeText={(value) => setScheduleEdits((current) => ({ ...current, [item.id]: { ...current[item.id], reason: value } }))}
                  placeholder="Reason for rescheduling or cancelling"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]}
                  value={scheduleEdits[item.id]?.reason || ''}
                />
                <View style={styles.chips}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={respondingTo === String(item.id) || !scheduleEdits[item.id]?.startsAt?.trim() || (scheduleEdits[item.id]?.reason || '').trim().length < 5}
                    onPress={() => changeTrainingSchedule(item, 'rescheduled')}
                    style={[styles.submitButton, { flex: 1, backgroundColor: colors.accent, opacity: respondingTo === String(item.id) ? 0.6 : 1 }]}
                  >
                    <Text style={{ color: colors.accentText, fontSize: 10, fontWeight: '900' }}>{respondingTo === String(item.id) ? 'SAVING…' : 'RESCHEDULE'}</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={respondingTo === String(item.id) || (scheduleEdits[item.id]?.reason || '').trim().length < 5}
                    onPress={() => confirmSessionCancellation(item)}
                    style={[styles.submitButton, { flex: 1, backgroundColor: colors.surfaceRaised, opacity: respondingTo === String(item.id) ? 0.6 : 1 }]}
                  >
                    <Text style={{ color: colors.dangerText, fontSize: 10, fontWeight: '800' }}>CANCEL SESSION</Text>
                  </Pressable>
                </View>
              </>
            ) : null}
            {slug === 'diet' && item.has_document ? <PrivateDietDocumentButton planId={item.id} /> : null}
            {slug !== 'feedback' && item.response ? <Text style={[styles.recordDescription, { color: colors.cyan }]}>Academy response: {item.response}</Text> : null}
            {slug === 'feedback' ? <FeedbackConversation feedbackId={item.id} initiallyOpen={String(item.id) === String(feedbackId || '')} key={`feedback-${item.id}-${feedbackId || ''}`} /> : null}
            {slug === 'tournaments' && item.participants?.map((participant) => (
              <View key={participant.id} style={[styles.record, { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 }]}>
                <Text style={[styles.recordTitle, { color: colors.text }]}>{participant.student_name}</Text>
                <Text style={[styles.recordDescription, { color: colors.textMuted }]}>Guardian consent: {String(participant.consent_status || 'not_required').replaceAll('_', ' ')}</Text>
                {participant.consent_note ? <Text style={[styles.recordDescription, { color: colors.textMuted }]}>Note: {participant.consent_note}</Text> : null}
                {user?.role === 'parent' && ['pending', 'approved', 'declined'].includes(participant.consent_status) ? (
                  <View style={styles.chips}>
                    {participant.consent_status !== 'approved' ? <Pressable onPress={() => confirmTournamentConsent(participant, 'approved')} disabled={respondingTo === String(participant.id)} style={[styles.submitButton, { flex: 1, backgroundColor: colors.accent, opacity: respondingTo === String(participant.id) ? 0.6 : 1 }]}>
                      <Text style={{ color: colors.accentText, fontSize: 10, fontWeight: '900' }}>APPROVE</Text>
                    </Pressable>
                      : null}
                    {participant.consent_status !== 'declined' ? <Pressable onPress={() => confirmTournamentConsent(participant, 'declined')} disabled={respondingTo === String(participant.id)} style={[styles.submitButton, { flex: 1, backgroundColor: colors.surfaceRaised, opacity: respondingTo === String(participant.id) ? 0.6 : 1 }]}>
                      <Text style={{ color: colors.dangerText, fontSize: 10, fontWeight: '800' }}>{participant.consent_status === 'approved' ? 'WITHDRAW APPROVAL' : 'DECLINE'}</Text>
                    </Pressable> : null}
                  </View>
                ) : null}
              </View>
            ))}
            {slug === 'promotions' ? (
              <>
                <StatusPill label={promotionStatusLabels[item.status] || item.status || 'Pending'} tone={promotionStatusTone[item.status] || 'warning'} />
                <Text style={[styles.recordDescription, { color: colors.textMuted }]}>
                  {[item.from_course?.name, item.to_course?.name].filter(Boolean).join(' → ') || 'Current course → next course'}
                </Text>
                {item.criterion_results ? (
                  <View style={[styles.criteriaPanel, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
                    <Label>ELIGIBILITY CRITERIA</Label>
                    {Object.entries(item.criterion_results).filter(([, criterion]) => criterion.required).map(([key, criterion]) => (
                      <View key={key} style={styles.criteriaRow}>
                        <Text style={[styles.recordDescription, { color: colors.text }]}>{criterion.name || key}</Text>
                        <Text style={[styles.recordDescription, { color: criterion.status === 'met' ? colors.successText : criterion.status === 'not_met' ? colors.dangerText : colors.warningText }]}>{String(criterion.status || 'pending').replace('_', ' ').toUpperCase()}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </>
            ) : null}
            {(user?.role === 'super_admin' || user?.role === 'admin') && slug === 'promotions' && ['eligible', 'pending_admin_approval'].includes(item.status) ? (
              <View style={styles.chips}>
                <Pressable onPress={() => decidePromotionAsAdmin(item, 'approved')} disabled={respondingTo === String(item.id)} style={[styles.submitButton, { flex: 1, backgroundColor: colors.accent, opacity: respondingTo === String(item.id) ? 0.6 : 1 }]}>
                  <Text style={{ color: colors.accentText, fontSize: 10, fontWeight: '900' }}>APPROVE</Text>
                </Pressable>
                <Pressable onPress={() => decidePromotionAsAdmin(item, 'rejected')} disabled={respondingTo === String(item.id)} style={[styles.submitButton, { flex: 1, backgroundColor: colors.surfaceRaised, opacity: respondingTo === String(item.id) ? 0.6 : 1 }]}>
                  <Text style={{ color: colors.dangerText, fontSize: 10, fontWeight: '800' }}>REJECT</Text>
                </Pressable>
              </View>
            ) : null}
            {user?.role === 'parent' && slug === 'promotions' && item.status === 'pending_parent_approval' ? (
              <View style={styles.chips}>
                <Pressable onPress={() => decidePromotion(item, 'approved')} disabled={respondingTo === String(item.id)} style={[styles.submitButton, { flex: 1, backgroundColor: colors.accent, opacity: respondingTo === String(item.id) ? 0.6 : 1 }]}>
                  <Text style={{ color: colors.accentText, fontSize: 10, fontWeight: '900' }}>{respondingTo === String(item.id) ? 'SENDING…' : 'APPROVE'}</Text>
                </Pressable>
                <Pressable onPress={() => decidePromotion(item, 'rejected')} disabled={respondingTo === String(item.id)} style={[styles.submitButton, { flex: 1, backgroundColor: colors.surfaceRaised, opacity: respondingTo === String(item.id) ? 0.6 : 1 }]}>
                  <Text style={{ color: colors.dangerText, fontSize: 10, fontWeight: '800' }}>DECLINE</Text>
                </Pressable>
              </View>
            ) : null}
            {user?.role === 'coach' && slug === 'tournaments' ? (
              <Pressable onPress={() => addStudentToTournament(item)} disabled={respondingTo === String(item.id) || !selectedAssessmentStudent} style={[styles.submitButton, { backgroundColor: colors.surfaceRaised, opacity: respondingTo === String(item.id) ? 0.6 : 1 }]}>
                <Text style={{ color: colors.cyan, fontSize: 10, fontWeight: '900' }}>{respondingTo === String(item.id) ? 'ADDING…' : `ADD ${selectedAssessmentStudent?.name || 'STUDENT'} TO EVENT`}</Text>
              </Pressable>
            ) : null}
          </Card>
        );
      }) : null}
      {slug === 'payments' && paymentMessage ? <Text accessibilityRole="alert" style={[styles.formMessage, { color: paymentMessage.includes('opened') || paymentMessage.includes('prepared') ? colors.successText : colors.warningText }]}>{paymentMessage}</Text> : null}
      {formMessage && !(user?.role === 'coach' && slug === 'performance') ? <Text accessibilityRole="alert" style={[styles.formMessage, { color: colors.cyan }]}>{formMessage}</Text> : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  back: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginBottom: 4 },
  description: { fontSize: 13, lineHeight: 19, marginTop: -10 },
  empty: { alignItems: 'center', paddingVertical: 26, gap: 10 },
  icon: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 15, fontWeight: '800', textAlign: 'center' },
  emptyText: { fontSize: 12, lineHeight: 18, textAlign: 'center', maxWidth: 280 },
  endpoint: { fontSize: 10, fontWeight: '800', marginTop: 3, textAlign: 'center' },
  record: { gap: 6 },
  recordTitle: { fontSize: 14, fontWeight: '800' },
  recordDescription: { fontSize: 11 },
  form: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  promotionSummary: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  promotionFilters: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { borderWidth: 1, borderRadius: 100, minWidth: 44, minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center' },
  scoreField: { gap: 6 },
  input: { minHeight: 44, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontSize: 12 },
  timeInput: { flex: 1, minWidth: 130 },
  rangeInput: { flex: 1, minWidth: 130 },
  remarks: { minHeight: 78, borderWidth: 1, borderRadius: 12, padding: 11, textAlignVertical: 'top', fontSize: 12 },
  formMessage: { fontSize: 11, lineHeight: 16 },
  fieldError: { fontSize: 10, lineHeight: 15, marginTop: -3 },
  criteriaPanel: { gap: 8, borderWidth: 1, borderRadius: 12, padding: 12 },
  criteriaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  paymentCard: { gap: 10 },
  paymentForm: { gap: 8 },
  paymentHistoryRow: { borderTopWidth: 1, paddingTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  paymentHistoryCopy: { flex: 1, gap: 4 },
  receiptButton: { minHeight: 44, borderRadius: 10, paddingHorizontal: 10, justifyContent: 'center', alignItems: 'center' },
  submitButton: { minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
});
