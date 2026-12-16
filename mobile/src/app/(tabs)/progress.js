import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Card, EmptyState, Page, ScreenHeader } from '../../components/UI';
import { useTheme } from '../../theme/ThemeContext';
import { apiConfig, fetchDashboard, fetchModule, fetchParentChild, getSessionUser } from '../../services/api';
import { formatDateTime } from '../../utils/dateFormat';

function getAssessments(payload) {
  const rows = payload?.data?.data || payload?.data?.items || payload?.items || payload?.data || [];
  return Array.isArray(rows) ? rows : [];
}

export default function ProgressScreen() {
  const { colors } = useTheme();
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [userRole, setUserRole] = useState('coach');

  const loadProgress = useCallback(async (isActive = () => true) => {
    setError('');
    if (!apiConfig.isConfigured) {
      setLoading(false);
      setError('Connect to the academy server to view recorded assessments.');
      return;
    }

    try {
      const currentUser = await getSessionUser();
      if (isActive()) setUserRole(currentUser?.role || 'coach');
      if (currentUser?.role === 'parent') {
        const dashboardPayload = await fetchDashboard();
        const dashboard = dashboardPayload?.data || dashboardPayload;
        const children = Array.isArray(dashboard?.children) ? dashboard.children : [];
        const profiles = await Promise.all(children.map(async (row) => {
          const student = row.student || row;
          if (student.id == null) return [];
          const response = await fetchParentChild(student.id);
          const profile = response?.data || response;
          const history = profile?.assessments || profile?.student?.assessments || [];
          return Array.isArray(history) ? history.map((assessment) => ({ ...assessment, student_name: student.name })) : [];
        }));
        if (isActive()) setAssessments(profiles.flat());
      } else {
        const payload = await fetchModule('/api/v1/coach/performance');
        if (isActive()) setAssessments(getAssessments(payload));
      }
    } catch (requestError) {
      if (isActive()) setError(requestError.message || 'Could not load assessment records.');
    } finally {
      if (isActive()) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    loadProgress(() => active);
    return () => { active = false; };
  }, [loadProgress]));

  const refresh = async () => {
    setRefreshing(true);
    await loadProgress();
  };
  const chartRows = assessments
    .filter((assessment) => assessment.total_score != null && assessment.max_score != null && Number.isFinite(Number(assessment.total_score)) && Number(assessment.max_score) > 0)
    .slice(0, 6)
    .reverse();

  return (
    <Page>
      <ScreenHeader
        eyebrow={userRole === 'parent' ? 'FAMILY PORTAL' : 'ATHLETE DEVELOPMENT'}
        title="Progress"
        subtitle={userRole === 'parent' ? 'Recorded assessments for your linked children.' : 'Assessment history for your assigned students.'}
        action={(
          <Pressable accessibilityRole="button" accessibilityLabel="Refresh assessment progress" disabled={refreshing} onPress={refresh} style={styles.refreshButton}>
            <Text style={[styles.refresh, { color: colors.cyan }]}>{refreshing ? 'LOADING…' : '↻ REFRESH'}</Text>
          </Pressable>
        )}
      />

      {userRole === 'coach' ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/module/performance')}
          style={[styles.action, { backgroundColor: colors.accent }]}
        >
          <Text style={[styles.actionText, { color: colors.accentText }]}>CREATE ASSESSMENT</Text>
        </Pressable>
      ) : null}

      {loading ? <ActivityIndicator color={colors.accent} style={styles.loader} /> : null}
      {error ? (
        <EmptyState title="Progress unavailable" description={error} />
      ) : null}
      {!loading && !error && !assessments.length ? (
        <EmptyState title="No assessments recorded yet" description="Saved assessment results will appear here." />
      ) : null}
      {!loading && !error && chartRows.length ? (
        <Card style={styles.chartCard}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>Assessment score trend</Text>
          <Text style={[styles.remarks, { color: colors.textMuted }]}>Based on recorded scores and their saved maximum.</Text>
          {chartRows.map((assessment) => {
            const score = Number(assessment.total_score);
            const maximum = Number(assessment.max_score);
            const width = `${Math.max(0, Math.min(100, (score / maximum) * 100))}%`;
            return (
              <View key={`chart-${assessment.id}`} style={styles.chartRow}>
                <View style={styles.chartLabelRow}>
                  <Text numberOfLines={1} style={[styles.chartLabel, { color: colors.text }]}>{assessment.student_name || assessment.student?.name || assessment.assessment_type || 'Assessment'}</Text>
                  <Text style={[styles.chartValue, { color: colors.textMuted }]}>{score}/{maximum}</Text>
                </View>
                <View style={[styles.chartTrack, { backgroundColor: colors.surfaceRaised }]}>
                  <View style={[styles.chartBar, { width, backgroundColor: colors.accent }]} />
                </View>
              </View>
            );
          })}
        </Card>
      ) : null}
      {!loading && !error && assessments.map((assessment) => (
        <Card key={assessment.id} style={styles.assessmentCard}>
          <View style={styles.assessmentHeader}>
            <View style={[styles.scoreMark, { backgroundColor: colors.surfaceRaised }]}>
              <Text style={[styles.scoreGlyph, { color: colors.cyan }]}>↗</Text>
            </View>
            <View style={styles.assessmentCopy}>
              <Text style={[styles.assessmentTitle, { color: colors.text }]}>{assessment.student_name || assessment.student?.name || 'Assigned student'}</Text>
              <Text style={[styles.subtitle, { color: colors.textMuted }]}>{assessment.assessment_type || 'Assessment'} · {formatDateTime(assessment.assessed_at)}</Text>
            </View>
            <Text style={[styles.score, { color: colors.accent }]}>{assessment.total_score ?? '—'} / {assessment.max_score ?? '—'}</Text>
          </View>
          {assessment.remarks ? <Text style={[styles.remarks, { color: colors.textMuted }]}>{assessment.remarks}</Text> : null}
        </Card>
      ))}
    </Page>
  );
}

const styles = StyleSheet.create({
  subtitle: { fontSize: 12, lineHeight: 18 },
  refreshButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  refresh: { fontSize: 9, fontWeight: '900' },
  action: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 13, paddingHorizontal: 14 },
  actionText: { fontSize: 11, fontWeight: '900', letterSpacing: 0.4 },
  loader: { paddingVertical: 24 },
  assessmentCard: { gap: 10 },
  chartCard: { gap: 10 },
  chartTitle: { fontSize: 15, fontWeight: '900' },
  chartRow: { gap: 6 },
  chartLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  chartLabel: { flex: 1, fontSize: 10, fontWeight: '700' },
  chartValue: { fontSize: 10, fontWeight: '800' },
  chartTrack: { height: 8, overflow: 'hidden', borderRadius: 10 },
  chartBar: { height: '100%', borderRadius: 10 },
  assessmentHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  scoreMark: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  scoreGlyph: { fontSize: 20, fontWeight: '900' },
  assessmentCopy: { flex: 1, gap: 4 },
  assessmentTitle: { fontSize: 13, fontWeight: '800' },
  score: { fontSize: 11, fontWeight: '900' },
  remarks: { fontSize: 11, lineHeight: 17 },
});
