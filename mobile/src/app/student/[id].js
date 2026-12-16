import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { AttendanceRing, Card, Heading, Label, Page } from '../../components/UI';
import PrivateDietDocumentButton from '../../components/PrivateDietDocumentButton';
import { useNotifications } from '../../components/NotificationProvider';
import { useTheme } from '../../theme/ThemeContext';
import { apiConfig, fetchModule, fetchParentChild, getSessionUser, submitParentFeedback } from '../../services/api';
import { formatDate, formatDateTime } from '../../utils/dateFormat';

export default function StudentDetailScreen() {
  const { id } = useLocalSearchParams();
  const { colors } = useTheme();
  const notify = useNotifications();
  const [student, setStudent] = useState(null);
  const [profile, setProfile] = useState(null);
  const [physicalHistory, setPhysicalHistory] = useState([]);
  const [user, setUser] = useState(null);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackStatus, setFeedbackStatus] = useState('');
  const [sendingFeedback, setSendingFeedback] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    if (!apiConfig.isConfigured) return undefined;
    const timer = setTimeout(() => {
      setLoading(true);
      getSessionUser().then(async (currentUser) => {
        const result = currentUser?.role === 'parent'
          ? await fetchParentChild(id)
          : await fetchModule(`/api/v1/coach/students/${encodeURIComponent(String(id))}`);
        const physicalResult = currentUser?.role === 'parent' || currentUser?.role === 'coach'
          ? await fetchModule(`/api/v1/students/${encodeURIComponent(String(id))}/physical-assessments`)
          : null;
        const data = result?.data || result;
        if (active) {
          setUser(currentUser);
          setProfile(data);
          setStudent(data?.student || data);
          setPhysicalHistory(Array.isArray(physicalResult?.data) ? physicalResult.data : []);
        }
      })
        .catch((err) => { if (active) setError(err.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 0);
    return () => { active = false; clearTimeout(timer); };
  }, [id]));

  const sendFeedback = async () => {
    const message = feedbackMessage.trim();
    if (!message) {
      setFeedbackStatus('Enter feedback before submitting.');
      return;
    }
    setSendingFeedback(true);
    setFeedbackStatus('');
    try {
      const result = await submitParentFeedback(id, message);
      setFeedbackMessage('');
      setFeedbackStatus('');
      notify(result?.message || 'Feedback sent to the academy.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSendingFeedback(false);
    }
  };
  const assessmentHistory = Array.isArray(profile?.assessments)
    ? profile.assessments
    : Array.isArray(student?.assessments) ? student.assessments : [];
  const chartAssessments = assessmentHistory
    .filter((assessment) => assessment.total_score != null && assessment.max_score != null && Number.isFinite(Number(assessment.total_score)) && Number(assessment.max_score) > 0)
    .slice(0, 5)
    .reverse();

  return (
    <Page>
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back to students" style={styles.back}><Text style={{ color: colors.cyan, fontSize: 12, fontWeight: '800' }}>‹  STUDENTS</Text></Pressable>
      <Label color={colors.accent}>{user?.role === 'coach' ? 'PLAYER PROFILE' : 'STUDENT PROGRESS'}</Label>
      <Heading>{student?.name || 'Student profile'}</Heading>
      {loading ? <ActivityIndicator color={colors.accent} style={{ padding: 28 }} /> : !apiConfig.isConfigured ? (
        <Card style={styles.empty}><Text style={[styles.emptyTitle, { color: colors.text }]}>Profile data is protected</Text><Text style={[styles.copy, { color: colors.textMuted }]}>Connect the academy server and sign in with an authorized staff account to load student information.</Text></Card>
      ) : error ? (
        <Card style={styles.empty}><Text style={[styles.emptyTitle, { color: colors.text }]}>Couldn’t open this profile</Text><Text style={[styles.copy, { color: colors.textMuted }]}>{error}</Text></Card>
      ) : student ? (
        <>
          <Card style={[styles.profileHero, { backgroundColor: colors.hero, borderColor: colors.hero }]}>
            <View style={[styles.profileMark, { backgroundColor: colors.highlight }]}>
            <Text style={[styles.profileMarkText, { color: colors.highlightText }]}>{(student.name || 'S').trim().slice(0, 1).toUpperCase()}</Text>
            </View>
            <View style={styles.profileHeroCopy}>
              <Text style={[styles.profileSport, { color: colors.heroText }]}>{student.sport?.name || student.sport || 'Academy profile'}</Text>
              <Text style={[styles.profileMeta, { color: colors.heroMuted }]}>
                {[student.branch?.name || student.branch, student.batch?.name || student.batches?.[0]?.name].filter(Boolean).join(' · ') || 'Branch and batch not available'}
              </Text>
              {student.course_level || student.batches?.[0]?.course?.course_type ? (
                <Text style={[styles.profileLevel, { color: colors.highlight }]}>
                  {student.course_level || student.batches?.[0]?.course?.course_type}
                </Text>
              ) : null}
            </View>
          </Card>
          {profile?.attendance || assessmentHistory.length ? (
            <Card style={styles.performanceOverview}>
              {profile?.attendance ? (
                <View style={[styles.overviewMetric, { borderBottomColor: colors.border }]}>
                  <AttendanceRing value={profile.attendance.percentage} size={86} />
                  <View style={styles.overviewCopy}>
                    <Label>ATTENDANCE</Label>
                    <Text style={[styles.value, { color: colors.text }]}>{profile.attendance.present ?? '—'} present · {profile.attendance.marked ?? '—'} marked</Text>
                  </View>
                </View>
              ) : null}
              {chartAssessments.length ? (
                <View style={styles.trendSection}>
                  <Label>PERFORMANCE TREND · RECORDED ASSESSMENTS</Label>
                  {chartAssessments.map((assessment) => {
                    const score = Number(assessment.total_score);
                    const maximum = Number(assessment.max_score);
                    return (
                      <View key={`profile-chart-${assessment.id}`} style={styles.trendRow}>
                        <View style={styles.trendCopy}>
                          <Text numberOfLines={1} style={[styles.detailCopy, { color: colors.text }]}>{String(assessment.assessment_type || 'Assessment').replace(/_/g, ' ')}</Text>
                          <Text style={[styles.detailCopy, { color: colors.textMuted }]}>{score} / {maximum}</Text>
                        </View>
                        <View style={[styles.trendTrack, { backgroundColor: colors.surfaceRaised }]}>
                          <View style={[styles.trendBar, { width: `${Math.max(0, Math.min(100, (score / maximum) * 100))}%`, backgroundColor: colors.accent }]} />
                        </View>
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </Card>
          ) : null}
          {[['STUDENT ID', student.student_id || student.id], ['DATE OF BIRTH', student.date_of_birth ? formatDate(student.date_of_birth) : null], ['GENDER', student.gender], ['SPORT', student.sport?.name || student.sport], ['POSITION / CATEGORY', student.position || student.category || student.sports_category], ['BRANCH', student.branch?.name || student.branch], ['BATCH', student.batch?.name || student.batch?.batch?.name || student.batches?.[0]?.name], ['COURSE LEVEL', student.course_level || student.batches?.[0]?.course?.course_type], ['DIET PREFERENCE', student.diet_preference], ['FOOD ALLERGIES', student.food_allergies], ['MEDICAL CONDITIONS', student.medical_conditions], ['PARENT', student.parent_name], ['PARENT CONTACT', student.parent_contact], ['STATUS', student.status]].map(([label, value]) => <Card key={label} style={styles.detail}><Label>{label}</Label><Text style={[styles.value, { color: colors.text }]}>{value || '—'}</Text></Card>)}
          {physicalHistory.length ? (
            <Card style={styles.detail}>
              <Label>PHYSICAL INFORMATION</Label>
              {physicalHistory.slice(0, 3).map((measurement) => (
                <Text key={measurement.id} style={[styles.detailCopy, { color: colors.textMuted }]}>
                  {measurement.measured_at ? formatDate(measurement.measured_at) : 'Recorded'} · Height {measurement.height_cm || '—'} cm · Weight {measurement.weight_kg || '—'} kg
                </Text>
              ))}
            </Card>
          ) : null}
          {user?.role !== 'coach' && profile ? (
            <>
              <Card style={styles.detail}>
                <Label>PERFORMANCE</Label>
                <Text style={[styles.value, { color: colors.text }]}>{profile.performance?.percentage == null ? 'Not available' : `${profile.performance.percentage}% overall`}</Text>
                <Text style={[styles.detailCopy, { color: colors.textMuted }]}>{assessmentHistory.length} recorded assessments</Text>
              </Card>
              {assessmentHistory.slice(0, 5).map((assessment) => (
                <Card key={`assessment-${assessment.id}`} style={styles.detail}>
                  <Label>{String(assessment.assessment_type || 'ASSESSMENT').replace(/_/g, ' ')}</Label>
                  <Text style={[styles.value, { color: colors.text }]}>{assessment.total_score ?? '—'} / {assessment.max_score ?? '—'}</Text>
                  <Text style={[styles.detailCopy, { color: colors.textMuted }]}>{assessment.assessed_at ? formatDate(assessment.assessed_at) : ''}{assessment.remarks ? ` · ${assessment.remarks}` : ''}</Text>
                </Card>
              ))}
              {(profile.promotion_history || []).slice(0, 3).map((promotion) => (
                <Card key={`promotion-${promotion.id}`} style={styles.detail}>
                  <Label>PROMOTION STATUS</Label>
                  <Text style={[styles.value, { color: colors.text }]}>{promotion.status || 'Pending review'}</Text>
                  <Text style={[styles.detailCopy, { color: colors.textMuted }]}>{promotion.from_course?.name || 'Current course'} → {promotion.to_course?.name || 'Next course'}</Text>
                </Card>
              ))}
              {(profile.shared_records?.training_schedules || []).slice(0, 3).map((session) => (
                <Card key={`session-${session.id}`} style={styles.detail}>
                  <Label>TRAINING SESSION</Label><Text style={[styles.value, { color: colors.text }]}>{session.title || session.name || 'Scheduled training'}</Text>
                  <Text style={[styles.detailCopy, { color: colors.textMuted }]}>{formatDateTime(session.starts_at || session.starts_on)}</Text>
                </Card>
              ))}
              {(profile.shared_records?.diet_plans || []).slice(0, 3).map((plan) => (
                <Card key={`diet-${plan.id}`} style={styles.detail}>
                  <Label>DIET / FITNESS PLAN</Label><Text style={[styles.value, { color: colors.text }]}>{plan.title}</Text>
                  <Text style={[styles.detailCopy, { color: colors.textMuted }]}>{plan.description}</Text>
                  {plan.has_document ? <PrivateDietDocumentButton planId={plan.id} /> : null}
                </Card>
              ))}
              {(profile.fee_summary?.records || []).map((fee) => (
                <Card key={`fee-${fee.id}`} style={styles.detail}>
                  <Label>FEES</Label><Text style={[styles.value, { color: colors.text }]}>{fee.status || fee.total_fee}</Text>
                  <Text style={[styles.detailCopy, { color: colors.textMuted }]}>Total {fee.total_fee} · Paid {fee.paid_amount || '—'} · Balance {fee.balance || profile.fee_summary.pending_amount}</Text>
                </Card>
              ))}
              {(profile.shared_records?.certificates || []).map((certificate) => (
                <Card key={`certificate-${certificate.id}`} style={styles.detail}>
                  <Label>CERTIFICATE</Label><Text style={[styles.value, { color: colors.text }]}>{certificate.title || certificate.course_name}</Text>
                </Card>
              ))}
              <Label>STUDENT MODULES</Label>
              <View style={styles.moduleGrid}>
                {[
                  ['attendance', 'Attendance'],
                  ['performance', 'Assessments'],
                  ['promotions', 'Promotions'],
                  ['training', 'Training content'],
                  ['diet', 'Diet & fitness'],
                  ['feedback', 'Feedback history'],
                  ['tournaments', 'Tournaments'],
                  ['notifications', 'Notifications'],
                  ['payments', 'Fees & payments'],
                  ['certificates', 'Certificates'],
                ].map(([slug, title]) => (
                  <Pressable
                    key={slug}
                    onPress={() => router.push({ pathname: '/module/[slug]', params: { slug, studentId: String(id) } })}
                    style={[styles.moduleLink, { backgroundColor: colors.surface, borderColor: colors.border }]}
                    accessibilityRole="button"
                  >
                    <Text style={{ color: colors.cyan, fontSize: 11, fontWeight: '800' }}>{title}</Text>
                  </Pressable>
                ))}
              </View>
              <Card style={styles.detail}>
                <Label>PARENT FEEDBACK</Label>
                <TextInput
                  value={feedbackMessage}
                  onChangeText={setFeedbackMessage}
                  multiline
                  maxLength={5000}
                  placeholder="Share a suggestion, concern, or training feedback"
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel="Feedback message"
                  style={[styles.feedbackInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]}
                />
                {feedbackStatus ? <Text accessibilityRole="alert" style={[styles.detailCopy, { color: feedbackStatus.includes('sent') ? colors.successText : colors.warningText }]}>{feedbackStatus}</Text> : null}
                <Pressable onPress={sendFeedback} disabled={sendingFeedback} style={[styles.feedbackButton, { backgroundColor: colors.accent, opacity: sendingFeedback ? 0.6 : 1 }]}>
                  <Text style={{ color: colors.accentText, fontSize: 12, fontWeight: '900' }}>{sendingFeedback ? 'SENDING…' : 'SEND FEEDBACK'}</Text>
                </Pressable>
              </Card>
            </>
          ) : null}
        </>
      ) : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  back: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginBottom: 4 },
  empty: { alignItems: 'center', paddingVertical: 24, gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: '800', textAlign: 'center' },
  copy: { fontSize: 12, lineHeight: 18, textAlign: 'center', maxWidth: 280 },
  profileHero: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 16, borderRadius: 20 },
  profileMark: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  profileMarkText: { fontSize: 17, fontWeight: '900' },
  profileHeroCopy: { flex: 1, gap: 4 },
  profileSport: { fontSize: 15, fontWeight: '800' },
  profileMeta: { fontSize: 11, lineHeight: 16 },
  profileLevel: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  performanceOverview: { gap: 14 },
  overviewMetric: { flexDirection: 'row', alignItems: 'center', gap: 13, borderBottomWidth: 1, paddingBottom: 12 },
  overviewCopy: { flex: 1, gap: 5 },
  trendSection: { gap: 10 },
  trendRow: { gap: 5 },
  trendCopy: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  trendTrack: { height: 8, borderRadius: 10, overflow: 'hidden' },
  trendBar: { height: '100%', borderRadius: 10 },
  detail: { gap: 7 },
  value: { fontSize: 14, fontWeight: '700' },
  detailCopy: { fontSize: 11, lineHeight: 16 },
  feedbackInput: { minHeight: 96, borderWidth: 1, borderRadius: 12, padding: 12, textAlignVertical: 'top', fontSize: 12 },
  feedbackButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  moduleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  moduleLink: { borderWidth: 1, borderRadius: 12, minHeight: 44, paddingVertical: 11, paddingHorizontal: 12, minWidth: '47%', alignItems: 'center', justifyContent: 'center' },
});
