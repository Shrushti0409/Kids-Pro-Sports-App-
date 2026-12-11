import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Card, Heading, Label, Page } from '../../components/UI';
import { useNotifications } from '../../components/NotificationProvider';
import { useTheme } from '../../theme/ThemeContext';
import { apiConfig, fetchDashboard, fetchModule, fetchParentChild, getSessionUser, submitParentFeedback } from '../../services/api';
import { formatDate, formatDateTime } from '../../utils/dateFormat';

export default function StudentDetailScreen() {
  const { id } = useLocalSearchParams();
  const { colors } = useTheme();
  const notify = useNotifications();
  const [student, setStudent] = useState(null);
  const [profile, setProfile] = useState(null);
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
          : currentUser?.role === 'student'
            ? await fetchDashboard()
            : await fetchModule(`/api/v1/coach/students/${encodeURIComponent(String(id))}`);
        const data = result?.data || result;
        if (active) {
          setUser(currentUser);
          setProfile(data);
          setStudent(data?.student || data);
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

  return (
    <Page>
      <Pressable onPress={() => router.back()} style={styles.back}><Text style={{ color: colors.cyan, fontSize: 12, fontWeight: '800' }}>‹  STUDENTS</Text></Pressable>
      <Label color={colors.accent}>{user?.role === 'coach' ? 'PLAYER PROFILE' : 'STUDENT PROGRESS'}</Label>
      <Heading>{student?.name || 'Student profile'}</Heading>
      {loading ? <ActivityIndicator color={colors.accent} style={{ padding: 28 }} /> : !apiConfig.isConfigured ? (
        <Card style={styles.empty}><Text style={[styles.emptyTitle, { color: colors.text }]}>Profile data is protected</Text><Text style={[styles.copy, { color: colors.textMuted }]}>Connect the academy server and sign in with an authorized staff account to load student information.</Text></Card>
      ) : error ? (
        <Card style={styles.empty}><Text style={[styles.emptyTitle, { color: colors.text }]}>Couldn’t open this profile</Text><Text style={[styles.copy, { color: colors.textMuted }]}>{error}</Text></Card>
      ) : student ? (
        <>
          {[['STUDENT ID', student.student_id || student.id], ['SPORT', student.sport?.name || student.sport], ['BRANCH', student.branch?.name || student.branch], ['BATCH', student.batch?.name || student.batch?.batch?.name || student.batches?.[0]?.name], ['COURSE LEVEL', student.course_level || student.batches?.[0]?.course?.course_type], ['STATUS', student.status]].map(([label, value]) => <Card key={label} style={styles.detail}><Label>{label}</Label><Text style={[styles.value, { color: colors.text }]}>{value || '—'}</Text></Card>)}
          {user?.role !== 'coach' && profile ? (
            <>
              <Card style={styles.detail}>
                <Label>ATTENDANCE</Label>
                <Text style={[styles.value, { color: colors.text }]}>{profile.attendance?.percentage ?? 0}% · {profile.attendance?.present ?? 0} present of {profile.attendance?.marked ?? 0} marked</Text>
              </Card>
              <Card style={styles.detail}>
                <Label>PERFORMANCE</Label>
                <Text style={[styles.value, { color: colors.text }]}>{profile.performance?.percentage ?? 0}% overall</Text>
                <Text style={[styles.detailCopy, { color: colors.textMuted }]}>{profile.assessments?.length || 0} recent assessments</Text>
              </Card>
              {(profile.assessments || []).slice(0, 5).map((assessment) => (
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
                {feedbackStatus ? <Text accessibilityRole="alert" style={[styles.detailCopy, { color: feedbackStatus.includes('sent') ? colors.success : colors.warning }]}>{feedbackStatus}</Text> : null}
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
  back: { alignSelf: 'flex-start', paddingVertical: 3, marginBottom: 4 },
  empty: { alignItems: 'center', paddingVertical: 24, gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: '800', textAlign: 'center' },
  copy: { fontSize: 12, lineHeight: 18, textAlign: 'center', maxWidth: 280 },
  detail: { gap: 7 },
  value: { fontSize: 14, fontWeight: '700' },
  detailCopy: { fontSize: 11, lineHeight: 16 },
  feedbackInput: { minHeight: 96, borderWidth: 1, borderRadius: 12, padding: 12, textAlignVertical: 'top', fontSize: 12 },
  feedbackButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  moduleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  moduleLink: { borderWidth: 1, borderRadius: 12, paddingVertical: 11, paddingHorizontal: 12, minWidth: '47%', alignItems: 'center' },
});
