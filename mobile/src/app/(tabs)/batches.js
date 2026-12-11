import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Card, Heading, Label, Page } from '../../components/UI';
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
      <View style={styles.headingRow}>
        <View style={styles.headingCopy}>
          <Label color={colors.accent}>COACH WORKSPACE</Label>
          <Heading>Batches</Heading>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>Your assigned teams, attendance and sessions.</Text>
        </View>
        <Pressable onPress={refresh} disabled={refreshing} accessibilityRole="button" accessibilityLabel="Refresh batches">
          <Text style={[styles.refresh, { color: colors.cyan }]}>{refreshing ? 'LOADING…' : '↻ REFRESH'}</Text>
        </Pressable>
      </View>

      {loading ? <ActivityIndicator color={colors.accent} style={styles.loader} /> : null}
      {error ? (
        <Card style={styles.stateCard}>
          <Text style={[styles.batchName, { color: colors.text }]}>Could not load your batches</Text>
          <Text style={[styles.body, { color: colors.textMuted }]}>{error}</Text>
        </Card>
      ) : null}
      {!loading && !error && !batches.length ? (
        <Card style={styles.stateCard}>
          <Text style={[styles.batchName, { color: colors.text }]}>No batches assigned</Text>
          <Text style={[styles.body, { color: colors.textMuted }]}>Batches assigned to your coach account will appear here.</Text>
        </Card>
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
            <Text style={[styles.statText, { color: colors.textMuted }]}>{batch.students_count ?? batch.students?.length ?? 0} students</Text>
            <Text style={[styles.statText, { color: colors.textMuted }]}>{batch.attendances_count ?? 0} attendance records</Text>
          </View>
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
  headingRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  headingCopy: { flex: 1, gap: 7 },
  subtitle: { fontSize: 12, lineHeight: 18 },
  refresh: { fontSize: 9, fontWeight: '900', paddingBottom: 4 },
  loader: { paddingVertical: 24 },
  stateCard: { gap: 7, alignItems: 'flex-start' },
  batchCard: { gap: 12 },
  batchHeading: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  batchIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  batchCopy: { flex: 1, gap: 4 },
  batchName: { fontSize: 15, fontWeight: '800' },
  body: { fontSize: 11, lineHeight: 17 },
  stats: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, paddingTop: 10, gap: 8 },
  statText: { fontSize: 10, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 7 },
  actionButton: { flex: 1, minHeight: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  actionText: { fontSize: 8, fontWeight: '900', letterSpacing: 0.3 },
  studentList: { gap: 8 },
  studentRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  studentName: { fontSize: 11, fontWeight: '700' },
  studentLink: { fontSize: 8, fontWeight: '900' },
  moreButton: { minHeight: 44, borderWidth: 1, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  moreText: { fontSize: 11, fontWeight: '800' },
});
