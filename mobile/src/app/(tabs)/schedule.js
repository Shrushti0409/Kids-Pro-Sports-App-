import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Card, EmptyState, Label, Page, ScreenHeader, StatusPill } from '../../components/UI';
import { useTheme } from '../../theme/ThemeContext';
import { apiConfig, fetchDashboard, fetchModule, getSessionUser } from '../../services/api';
import { formatDateTime } from '../../utils/dateFormat';

export default function ScheduleScreen() {
  const { colors } = useTheme();
  const [children, setChildren] = useState([]);
  const [coachSessions, setCoachSessions] = useState([]);
  const [userRole, setUserRole] = useState('parent');
  const [selectedChildId, setSelectedChildId] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const selectedChild = children.find((row) => String(row.student?.id) === selectedChildId) || children[0];
  const student = selectedChild?.student;
  const schedules = userRole === 'coach' ? coachSessions : selectedChild?.shared_records?.training_schedules || [];

  const loadSchedule = useCallback(async (isActive = () => true) => {
    setError('');
    if (!apiConfig.isConfigured) {
      setLoading(false);
      setError('Connect to the academy server to view the current training schedule.');
      return;
    }

    try {
      const currentUser = await getSessionUser();
      if (isActive()) setUserRole(currentUser?.role || 'parent');
      if (currentUser?.role === 'coach') {
        const payload = await fetchModule('/api/v1/coach/training');
        const data = payload?.data?.data || payload?.data || payload;
        const rows = data?.training_schedules || data?.schedules || data?.items || data;
        if (isActive()) {
          setCoachSessions(Array.isArray(rows) ? rows : []);
          setChildren([]);
          setSelectedChildId('');
        }
        return;
      }
      const payload = await fetchDashboard();
      const data = payload?.data || payload;
      const rows = Array.isArray(data?.children) ? data.children : [];
      if (isActive()) {
        setChildren(rows);
        setSelectedChildId((current) => rows.some((row) => String(row.student?.id) === current)
          ? current
          : String(rows[0]?.student?.id || ''));
      }
    } catch (requestError) {
      if (isActive()) setError(requestError.message || 'Could not load the training schedule.');
    } finally {
      if (isActive()) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    loadSchedule(() => active);
    return () => { active = false; };
  }, [loadSchedule]));

  const refresh = async () => {
    setRefreshing(true);
    await loadSchedule();
  };

  return (
    <Page>
      <ScreenHeader
        eyebrow={userRole === 'coach' ? 'COACH CALENDAR' : 'PARENT PORTAL'}
        title={userRole === 'coach' ? 'Training calendar' : 'Training schedule'}
        subtitle={userRole === 'coach' ? 'Sessions assigned to your batches.' : 'View sessions published for your linked child.'}
        action={(
          <Pressable accessibilityRole="button" accessibilityLabel="Refresh training schedule" disabled={refreshing} onPress={refresh} style={styles.refreshButton}>
            <Text style={[styles.refresh, { color: colors.cyan }]}>{refreshing ? 'LOADING…' : '↻ REFRESH'}</Text>
          </Pressable>
        )}
      />

      {userRole === 'parent' && children.length > 1 ? (
        <View style={styles.childPicker}>
          <Label>SELECT CHILD</Label>
          <View style={styles.childRow}>
            {children.map((row) => {
              const active = String(row.student?.id) === selectedChildId;
              return (
                <Pressable
                  accessibilityRole="button"
                  key={row.student.id}
                  onPress={() => setSelectedChildId(String(row.student.id))}
                  style={[styles.childChip, { backgroundColor: active ? colors.accent : colors.surface, borderColor: active ? colors.accent : colors.border }]}
                >
                  <Text style={{ color: active ? colors.accentText : colors.text, fontSize: 11, fontWeight: '800' }}>{row.student.name}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {loading ? <ActivityIndicator color={colors.accent} style={styles.loader} /> : null}
      {error ? (
        <EmptyState title="Schedule unavailable" description={error} />
      ) : null}
      {!loading && !error && userRole === 'parent' && !student ? (
        <EmptyState
          title="No linked child found"
          description="Ask the academy to link your parent account to the child’s existing student profile."
        />
      ) : null}
      {!loading && !error && (userRole === 'coach' || student) && schedules.length === 0 ? (
        <EmptyState title="No sessions published yet" description={userRole === 'coach' ? 'Sessions assigned to your batches will appear here when available.' : 'The academy&apos;s current schedule will appear here when available.'} />
      ) : null}

      {!loading && !error && schedules.map((schedule) => {
        const batch = userRole === 'coach'
          ? schedule.batch || null
          : student?.batches?.find((row) => String(row.id) === String(schedule.batch_id));
        const scheduledStart = schedule.occurrence_starts_at || schedule.starts_at;
        const scheduledEnd = schedule.occurrence_ends_at || schedule.ends_at;
        const status = schedule.occurrence_status || 'scheduled';
        return (
          <Card key={schedule.id} style={styles.sessionCard}>
            <View style={styles.sessionHeader}>
              <View style={[styles.sessionMark, { backgroundColor: colors.surfaceRaised }]}>
                <Text style={[styles.sessionGlyph, { color: colors.accent }]}>◷</Text>
              </View>
              <View style={styles.sessionCopy}>
                <Text style={[styles.sessionTitle, { color: colors.text }]}>{batch?.name || schedule.batch_name || schedule.title || 'Training session'}</Text>
                <Text style={[styles.subtitle, { color: colors.textMuted }]}>{[schedule.sport?.name || batch?.sport?.name || schedule.sport_name, schedule.occurrence_venue || schedule.venue, schedule.branch?.name || schedule.branch_name || batch?.branch?.name].filter(Boolean).join(' · ') || schedule.weekday || 'Academy schedule'}</Text>
              </View>
              <StatusPill
                label={status.replace('_', ' ')}
                tone={status === 'cancelled' ? 'danger' : status === 'rescheduled' ? 'warning' : status === 'completed' ? 'success' : 'cyan'}
              />
            </View>
            <View style={[styles.sessionDetails, { borderTopColor: colors.border }]}>
              <Text style={[styles.detailText, { color: colors.textMuted }]}>{formatDateTime(scheduledStart)}{scheduledEnd ? ` – ${formatDateTime(scheduledEnd)}` : ''}</Text>
              {schedule.weekday ? <Text style={[styles.detailText, { color: colors.textMuted }]}>{schedule.weekday}</Text> : null}
              {schedule.occurrence_reason ? <Text style={[styles.detailText, { color: colors.warningText }]}>{schedule.occurrence_reason}</Text> : null}
              {schedule.occurrence_summary ? <Text style={[styles.detailText, { color: colors.text }]}>Summary: {schedule.occurrence_summary}</Text> : null}
              {schedule.occurrence_next_focus ? <Text style={[styles.detailText, { color: colors.text }]}>Next focus: {schedule.occurrence_next_focus}</Text> : null}
            </View>
            {schedule.occurrence_history?.length ? (
              <View style={[styles.history, { borderLeftColor: colors.border }]}>
                <Text style={[styles.detailText, { color: colors.text }]}>SESSION UPDATES</Text>
                {schedule.occurrence_history.map((event) => (
                  <View key={event.id}>
                    <Text style={[styles.detailText, { color: colors.text }]}>{String(event.action || 'updated').replace('_', ' ')} · {event.actor_name || 'Academy team'}</Text>
                    <Text style={[styles.detailText, { color: colors.textMuted }]}>{formatDateTime(event.created_at)}</Text>
                    {event.from_start || event.to_start ? <Text style={[styles.detailText, { color: colors.textMuted }]}>{event.from_start ? formatDateTime(event.from_start) : 'Created'} to {event.to_start ? formatDateTime(event.to_start) : 'not scheduled'}</Text> : null}
                    {event.reason ? <Text style={[styles.detailText, { color: colors.textMuted }]}>{event.reason}</Text> : null}
                  </View>
                ))}
              </View>
            ) : null}
          </Card>
        );
      })}
    </Page>
  );
}

const styles = StyleSheet.create({
  subtitle: { fontSize: 12, lineHeight: 18 },
  refreshButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  refresh: { fontSize: 9, fontWeight: '900' },
  childPicker: { gap: 8 },
  childRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  childChip: { minHeight: 44, justifyContent: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 12 },
  loader: { paddingVertical: 24 },
  sessionCard: { gap: 12 },
  sessionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sessionMark: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  sessionGlyph: { fontSize: 20, fontWeight: '900' },
  sessionCopy: { flex: 1, gap: 4 },
  sessionTitle: { fontSize: 14, fontWeight: '800' },
  sessionDetails: { borderTopWidth: 1, paddingTop: 10, gap: 5 },
  history: { borderLeftWidth: 2, paddingLeft: 10, gap: 8 },
  detailText: { fontSize: 10, lineHeight: 16 },
});
