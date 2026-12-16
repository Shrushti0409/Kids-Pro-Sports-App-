import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Card, EmptyState, Label, Page, ScreenHeader, StatusPill } from '../../components/UI';
import { fetchDashboard } from '../../services/api';
import { useTheme } from '../../theme/ThemeContext';

export default function BatchesScreen() {
  const { colors } = useTheme();
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadBatches = useCallback(async (isActive = () => true) => {
    setError('');
    try {
      const payload = await fetchDashboard();
      const data = payload?.data || payload;
      if (isActive()) setBatches(Array.isArray(data?.batches) ? data.batches : []);
    } catch (requestError) {
      if (isActive()) setError(requestError.message);
    } finally {
      if (isActive()) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    loadBatches(() => active);
    return () => { active = false; };
  }, [loadBatches]));

  const refresh = async () => {
    setRefreshing(true);
    await loadBatches();
  };

  return (
    <Page>
      <ScreenHeader
        eyebrow="COACH WORKSPACE"
        title="Batches"
        subtitle="Your assigned teams, attendance and sessions."
        action={(
          <Pressable onPress={refresh} disabled={refreshing} accessibilityRole="button" accessibilityLabel="Refresh batches" style={styles.refreshButton}>
            <Text style={[styles.refresh, { color: colors.cyan }]}>{refreshing ? 'LOADING…' : '↻ REFRESH'}</Text>
          </Pressable>
        )}
      />

      {loading ? <ActivityIndicator color={colors.accent} style={styles.loader} /> : null}
      {error ? (
        <Card style={styles.stateCard}>
          <Text style={[styles.batchName, { color: colors.text }]}>Could not load your batches</Text>
          <Text style={[styles.body, { color: colors.textMuted }]}>{error}</Text>
        </Card>
      ) : null}
      {!loading && !error && !batches.length ? (
        <EmptyState title="No batches assigned" description="Batches assigned to your coach account will appear here." />
      ) : null}

      {batches.map((batch) => (
        <Card key={batch.id} style={styles.batchCard}>
          <View style={styles.batchHeading}>
            <View style={[styles.batchIcon, { backgroundColor: `${colors.accent}18` }]}><Text style={{ color: colors.accent, fontSize: 17, fontWeight: '900' }}>▦</Text></View>
            <View style={styles.batchCopy}>
              <Text style={[styles.batchName, { color: colors.text }]}>{batch.name}</Text>
              <Text style={[styles.body, { color: colors.textMuted }]}>
                {[batch.sport?.name, batch.course?.name, batch.branch?.name].filter(Boolean).join(' · ') || 'Academy batch'}
              </Text>
            </View>
          </View>
          <View style={[styles.stats, { borderTopColor: colors.border }]}>
            <Text style={[styles.statText, { color: colors.textMuted }]}>{batch.students_count ?? batch.students?.length ?? '—'} students</Text>
            <Text style={[styles.statText, { color: colors.textMuted }]}>{batch.attendances_count ?? '—'} attendance records</Text>
          </View>
          <StatusPill label="Assigned batch" tone="cyan" />
          <View style={styles.actions}>
            <Pressable
              onPress={() => router.push({ pathname: '/coach/attendance', params: { batchId: String(batch.id) } })}
              accessibilityRole="button"
              style={[styles.actionButton, { backgroundColor: colors.accent }]}
            >
              <Text style={[styles.actionText, { color: colors.accentText }]}>ATTENDANCE</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push({ pathname: '/module/[slug]', params: { slug: 'training', batchId: String(batch.id) } })}
              accessibilityRole="button"
              style={[styles.actionButton, { backgroundColor: colors.surfaceRaised }]}
            >
              <Text style={[styles.actionText, { color: colors.cyan }]}>SESSIONS</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push({ pathname: '/module/[slug]', params: { slug: 'matches-sessions', batchId: String(batch.id) } })}
              accessibilityRole="button"
              style={[styles.actionButton, { backgroundColor: colors.surfaceRaised }]}
            >
              <Text style={[styles.actionText, { color: colors.text }]}>MATCHES</Text>
            </Pressable>
          </View>
          {batch.students?.length ? (
            <View style={styles.studentList}>
              <Label>ROSTER PREVIEW</Label>
              {batch.students.slice(0, 4).map((student) => (
                <Pressable key={student.id} onPress={() => router.push(`/student/${student.id}`)} accessibilityRole="button" style={styles.studentRow}>
                  <Text style={[styles.studentName, { color: colors.text }]}>{student.name}</Text>
                  <Text style={[styles.studentLink, { color: colors.cyan }]}>PROFILE  ›</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </Card>
      ))}

      <Pressable onPress={() => router.push('/coach/modules')} accessibilityRole="button" style={[styles.moreButton, { borderColor: colors.border }]}>
        <Text style={[styles.moreText, { color: colors.text }]}>Open other coach modules  ›</Text>
      </Pressable>
    </Page>
  );
}

const styles = StyleSheet.create({
  refreshButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  refresh: { fontSize: 9, fontWeight: '900' },
  loader: { paddingVertical: 24 },
  stateCard: { gap: 7, alignItems: 'flex-start' },
  batchCard: { gap: 13, borderRadius: 18 },
  batchHeading: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  batchIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  batchCopy: { flex: 1, gap: 4 },
  batchName: { fontSize: 16, fontWeight: '800' },
  body: { fontSize: 12, lineHeight: 18 },
  stats: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, paddingTop: 11, gap: 8 },
  statText: { flex: 1, fontSize: 11, lineHeight: 16, fontWeight: '600' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionButton: { flexGrow: 1, flexBasis: '30%', minHeight: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  actionText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.2 },
  studentList: { gap: 8 },
  studentRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  studentName: { fontSize: 11, fontWeight: '700' },
  studentLink: { fontSize: 8, fontWeight: '900' },
  moreButton: { minHeight: 44, borderWidth: 1, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  moreText: { fontSize: 11, fontWeight: '800' },
});
