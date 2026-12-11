import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Card, Heading, Label, Page } from '../../components/UI';
import { useNotifications } from '../../components/NotificationProvider';
import { useTheme } from '../../theme/ThemeContext';
import { formatDateTime, getLocalDateString } from '../../utils/dateFormat';
import {
  apiConfig,
  addTournamentParticipants,
  createAssessment,
  createDietPlan,
  createTournament,
  createTrainingContent,
  decidePromotionAsFamily,
  decidePromotionAsAdmin as decideAdminPromotion,
  fetchAssessmentParameters,
  fetchDashboard,
  fetchModule,
  getSessionUser,
  requestPromotionReview,
  respondToParentFeedback,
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

export default function ModuleScreen() {
  const { slug, studentId, batchId: routeBatchId } = useLocalSearchParams();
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
  const [entryTitle, setEntryTitle] = useState('');
  const [entryDescription, setEntryDescription] = useState('');
  const [dietCategory, setDietCategory] = useState('guidance');
  const [trainingCategory, setTrainingCategory] = useState('training_content');
  const [tournamentLevel, setTournamentLevel] = useState('academy');
  const [startsOn, setStartsOn] = useState(getLocalDateString());
  const [dietForBatch, setDietForBatch] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formMessage, setFormMessage] = useState('');
  const [feedbackDrafts, setFeedbackDrafts] = useState({});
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

  const saveAssessment = async () => {
    const student = selectedAssessmentStudent;
    if (!selectedBatch || !student) {
      setFormMessage('Select an assigned batch and student before saving.');
      return;
    }
    const parsedScores = {};
    for (const parameter of parameters) {
      const rawValue = scores[parameter.code];
      const value = Number(rawValue);
      if (rawValue === undefined || String(rawValue).trim() === '' || !Number.isFinite(value) || value < 0 || value > Number(parameter.maximum_score)) {
        setFormMessage(`Enter a score from 0 to ${parameter.maximum_score} for ${parameter.label}.`);
        return;
      }
      parsedScores[parameter.code] = value;
    }
    setSaving(true);
    setFormMessage('');
    try {
      await createAssessment({
        student_id: Number(student.id),
        batch_id: Number(selectedBatch.id),
        assessment_type: assessmentType,
        assessed_at: getLocalDateString(),
        scores: parsedScores,
        remarks: remarks.trim() || null,
      });
      setFormMessage('');
      notify('Assessment saved and shared with the academy.', 'success');
      setScores({});
      setRemarks('');
      const refreshed = await fetchModule(modulePath, selectedStudentId);
      setItems(getItems(refreshed));
    } catch (err) {
      setFormMessage('');
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const sendFeedbackResponse = async (item) => {
    const response = String(feedbackDrafts[item.id] || '').trim();
    if (!response) {
      setFormMessage('Enter a response before sending it.');
      return;
    }
    setRespondingTo(String(item.id));
    setFormMessage('');
    try {
      await respondToParentFeedback(item.id, response);
      setFeedbackDrafts((drafts) => ({ ...drafts, [item.id]: '' }));
      setFormMessage('');
      notify('Response sent to the parent.', 'success');
      const refreshed = await fetchModule(modulePath, selectedStudentId);
      setItems(getItems(refreshed));
    } catch (err) {
      setFormMessage('');
      notify(err.message, 'error');
    } finally {
      setRespondingTo('');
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
        result = await createDietPlan({
          batch_id: Number(selectedBatch.id),
          student_id: dietForBatch ? null : Number(selectedAssessmentStudent.id),
          category: dietCategory,
          title: entryTitle.trim(),
          description: entryDescription.trim(),
        });
      } else if (slug === 'promotions') {
        result = await requestPromotionReview(selectedAssessmentStudent.id, remarks.trim() || null, recommendation);
      } else if (slug === 'training') {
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
      } else if (slug === 'tournaments') {
        result = await createTournament({
          name: entryTitle.trim(),
          sport_id: Number(selectedBatch.sport_id),
          branch_id: Number(selectedBatch.branch_id),
          level: tournamentLevel.trim(),
          starts_on: startsOn,
          details: entryDescription.trim() || null,
        });
      }
      setFormMessage('');
      notify(result?.message || 'Saved successfully.', 'success');
      setEntryTitle('');
      setEntryDescription('');
      setRemarks('');
      await load();
    } catch (err) {
      setFormMessage('');
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  useFocusEffect(useCallback(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]));

  return (
    <Page>
      <Pressable onPress={() => router.back()} style={styles.back}><Text style={{ color: colors.cyan, fontSize: 12, fontWeight: '800' }}>‹  BACK</Text></Pressable>
      <Label color={colors.accent}>{info.eyebrow}</Label>
      <Heading>{info.title}</Heading>
      <Text style={[styles.description, { color: colors.textMuted }]}>
        {user?.role === 'parent' || user?.role === 'student'
          ? `${info.description} Records are loaded from the academy website.`
          : info.description}
      </Text>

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
              return <Pressable key={batch.id} onPress={() => { setBatchId(String(batch.id)); setAssessmentStudentId(String(batch.students?.[0]?.id || '')); }} style={[styles.chip, { backgroundColor: active ? colors.accent : colors.surfaceRaised, borderColor: active ? colors.accent : colors.border }]}><Text style={{ color: active ? colors.accentText : colors.text, fontSize: 10, fontWeight: '800' }}>{batch.name}</Text></Pressable>;
            })}
          </View>
          <Label>STUDENT</Label>
          <View style={styles.chips}>
            {selectedStudents.map((student) => {
              const active = String(student.id) === String(selectedAssessmentStudent?.id);
              return <Pressable key={student.id} onPress={() => setAssessmentStudentId(String(student.id))} style={[styles.chip, { backgroundColor: active ? colors.surfaceRaised : colors.surface, borderColor: active ? colors.cyan : colors.border }]}><Text style={{ color: active ? colors.cyan : colors.text, fontSize: 10, fontWeight: '800' }}>{student.name}</Text></Pressable>;
            })}
          </View>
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
          {formMessage ? <Text accessibilityRole="alert" style={[styles.formMessage, { color: formMessage.includes('saved') ? colors.success : colors.warning }]}>{formMessage}</Text> : null}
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
                {['guidance', 'diet_chart', 'fitness_diet', 'energy_diet', 'strength_diet'].map((category) => {
                  const active = dietCategory === category;
                  return <Pressable key={category} onPress={() => setDietCategory(category)} style={[styles.chip, { backgroundColor: active ? colors.accent : colors.surfaceRaised, borderColor: active ? colors.accent : colors.border }]}><Text style={{ color: active ? colors.accentText : colors.text, fontSize: 10, fontWeight: '800' }}>{category.replace(/_/g, ' ')}</Text></Pressable>;
                })}
              </View>
              <TextInput value={entryTitle} onChangeText={setEntryTitle} placeholder="Plan title" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Diet plan title" />
              <TextInput value={entryDescription} onChangeText={setEntryDescription} multiline placeholder="Diet and fitness guidance" placeholderTextColor={colors.textMuted} style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Diet plan details" />
            </>
          ) : null}
          {slug === 'promotions' ? (
            <>
              <Text style={[styles.recordDescription, { color: colors.textMuted }]}>The academy calculates eligibility from saved attendance and assessments. This creates a review request; it does not promote the student automatically.</Text>
              <Label>COACH DECISION</Label>
              <View style={styles.chips}>
                {[['recommend', 'RECOMMEND'], ['continue', 'CONTINUE LEVEL'], ['reassessment', 'REASSESSMENT']].map(([value, label]) => (
                  <Pressable key={value} onPress={() => setRecommendation(value)} style={[styles.chip, { backgroundColor: recommendation === value ? colors.accent : colors.surfaceRaised, borderColor: recommendation === value ? colors.accent : colors.border }]}>
                    <Text style={{ color: recommendation === value ? colors.accentText : colors.text, fontSize: 10, fontWeight: '800' }}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput value={remarks} onChangeText={setRemarks} multiline placeholder="Coach recommendation or guidance" placeholderTextColor={colors.textMuted} style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Promotion recommendation" />
            </>
          ) : null}
          {slug === 'training' ? (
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
              <TextInput value={tournamentLevel} onChangeText={setTournamentLevel} placeholder="Tournament level" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Tournament level" />
              <TextInput value={startsOn} onChangeText={setStartsOn} placeholder="Start date (YYYY-MM-DD)" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Tournament start date" />
              <TextInput value={entryDescription} onChangeText={setEntryDescription} multiline placeholder="Tournament details and venue" placeholderTextColor={colors.textMuted} style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Tournament details" />
            </>
          ) : null}
          {formMessage ? <Text accessibilityRole="alert" style={[styles.formMessage, { color: formMessage.includes('success') || formMessage.includes('recorded') || formMessage.includes('published') || formMessage.includes('created') ? colors.success : colors.warning }]}>{formMessage}</Text> : null}
          <Pressable onPress={saveCoachModule} disabled={saving || loading} style={[styles.submitButton, { backgroundColor: colors.accent, opacity: saving ? 0.6 : 1 }]}>
            <Text style={{ color: colors.accentText, fontSize: 12, fontWeight: '900' }}>{saving ? 'SAVING…' : 'SUBMIT'}</Text>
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
      {apiConfig.isConfigured && !loading && !error ? items.map((item, index) => {
        const title = item.title || item.name || item.student?.name || item.student_name || item.batch_name || info.title;
        const recordDate = item.date || item.starts_at || item.assessed_at || item.feedback_at || item.starts_on || item.meeting_date;
        const detail = item.description || item.message || item.status || (recordDate ? formatDateTime(recordDate) : 'Academy record');
        return (
          <Card key={item.id || index} style={styles.record}>
            <Text style={[styles.recordTitle, { color: colors.text }]}>{title}</Text>
            <Text style={[styles.recordDescription, { color: colors.textMuted }]}>{detail}</Text>
            {item.response ? <Text style={[styles.recordDescription, { color: colors.cyan }]}>Academy response: {item.response}</Text> : null}
            {slug === 'promotions' && item.criterion_results ? (
              <Text style={[styles.recordDescription, { color: colors.textMuted }]}>
                {Object.entries(item.criterion_results).filter(([, criterion]) => criterion.required).map(([key, criterion]) => `${criterion.name || key}: ${criterion.status}`).join(' · ')}
              </Text>
            ) : null}
            {(user?.role === 'super_admin' || user?.role === 'admin') && slug === 'promotions' && ['eligible', 'pending_admin_approval'].includes(item.status) ? (
              <View style={styles.chips}>
                <Pressable onPress={() => decidePromotionAsAdmin(item, 'approved')} disabled={respondingTo === String(item.id)} style={[styles.submitButton, { flex: 1, backgroundColor: colors.accent, opacity: respondingTo === String(item.id) ? 0.6 : 1 }]}>
                  <Text style={{ color: colors.accentText, fontSize: 10, fontWeight: '900' }}>APPROVE</Text>
                </Pressable>
                <Pressable onPress={() => decidePromotionAsAdmin(item, 'rejected')} disabled={respondingTo === String(item.id)} style={[styles.submitButton, { flex: 1, backgroundColor: colors.surfaceRaised, opacity: respondingTo === String(item.id) ? 0.6 : 1 }]}>
                  <Text style={{ color: colors.danger, fontSize: 10, fontWeight: '900' }}>REJECT</Text>
                </Pressable>
              </View>
            ) : null}
            {user?.role === 'parent' && slug === 'promotions' && item.status === 'pending_parent_approval' ? (
              <View style={styles.chips}>
                <Pressable onPress={() => decidePromotion(item, 'approved')} disabled={respondingTo === String(item.id)} style={[styles.submitButton, { flex: 1, backgroundColor: colors.accent, opacity: respondingTo === String(item.id) ? 0.6 : 1 }]}>
                  <Text style={{ color: colors.accentText, fontSize: 10, fontWeight: '900' }}>{respondingTo === String(item.id) ? 'SENDING…' : 'APPROVE'}</Text>
                </Pressable>
                <Pressable onPress={() => decidePromotion(item, 'rejected')} disabled={respondingTo === String(item.id)} style={[styles.submitButton, { flex: 1, backgroundColor: colors.surfaceRaised, opacity: respondingTo === String(item.id) ? 0.6 : 1 }]}>
                  <Text style={{ color: colors.danger, fontSize: 10, fontWeight: '900' }}>DECLINE</Text>
                </Pressable>
              </View>
            ) : null}
            {user?.role === 'coach' && slug === 'tournaments' ? (
              <Pressable onPress={() => addStudentToTournament(item)} disabled={respondingTo === String(item.id) || !selectedAssessmentStudent} style={[styles.submitButton, { backgroundColor: colors.surfaceRaised, opacity: respondingTo === String(item.id) ? 0.6 : 1 }]}>
                <Text style={{ color: colors.cyan, fontSize: 10, fontWeight: '900' }}>{respondingTo === String(item.id) ? 'ADDING…' : `ADD ${selectedAssessmentStudent?.name || 'STUDENT'} TO EVENT`}</Text>
              </Pressable>
            ) : null}
            {user?.role === 'coach' && slug === 'feedback' && !item.responded_at ? (
              <>
                <TextInput value={feedbackDrafts[item.id] || ''} onChangeText={(value) => setFeedbackDrafts((drafts) => ({ ...drafts, [item.id]: value }))} multiline placeholder="Write an academy response" placeholderTextColor={colors.textMuted} style={[styles.remarks, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} accessibilityLabel="Feedback response" />
                <Pressable onPress={() => sendFeedbackResponse(item)} disabled={respondingTo === String(item.id)} style={[styles.submitButton, { backgroundColor: colors.accent, opacity: respondingTo === String(item.id) ? 0.6 : 1 }]}>
                  <Text style={{ color: colors.accentText, fontSize: 11, fontWeight: '900' }}>{respondingTo === String(item.id) ? 'SENDING…' : 'SEND RESPONSE'}</Text>
                </Pressable>
              </>
            ) : null}
          </Card>
        );
      }) : null}
      {formMessage && !(user?.role === 'coach' && slug === 'performance') ? <Text accessibilityRole="alert" style={[styles.formMessage, { color: colors.cyan }]}>{formMessage}</Text> : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  back: { alignSelf: 'flex-start', paddingVertical: 3, marginBottom: 4 },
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
  chip: { borderWidth: 1, borderRadius: 100, paddingHorizontal: 10, paddingVertical: 8 },
  scoreField: { gap: 6 },
  input: { minHeight: 44, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontSize: 12 },
  remarks: { minHeight: 78, borderWidth: 1, borderRadius: 12, padding: 11, textAlignVertical: 'top', fontSize: 12 },
  formMessage: { fontSize: 11, lineHeight: 16 },
  submitButton: { minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
});
