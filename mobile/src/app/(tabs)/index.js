import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { ActionButton, Card, Heading, Label, Page, Symbol } from '../../components/UI';
import { useTheme } from '../../theme/ThemeContext';
import { apiConfig, fetchDashboard, getSessionUser } from '../../services/api';
import { formatDateTime } from '../../utils/dateFormat';

function Metric({ label, value, note, accent }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.metric, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={[styles.metricDot, { backgroundColor: accent || colors.accent }]} />
      <Text style={[styles.metricValue, { color: colors.text }]}>{value}</Text>
      <Text style={[styles.metricLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.metricNote, { color: colors.textMuted }]}>{note}</Text>
    </View>
  );
}

export default function DashboardScreen() {
  const { colors, isDark, toggleMode } = useTheme();
  const [dashboard, setDashboard] = useState(null);
  const [user, setUser] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = useCallback(async () => {
    setError('');
    try {
      const currentUser = await getSessionUser();
      const payload = await fetchDashboard();
      const data = payload?.data || payload;
      setUser(currentUser);
      setDashboard({
        ...data,
        assigned_students: data.assigned_students ?? data.student_count,
        present_today: data.present_today ?? data.present_count,
      });
    } catch (err) {
      setError(err.message);
      setDashboard(null);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    loadDashboard();
    const timer = setInterval(loadDashboard, 30000);
    return () => clearInterval(timer);
  }, [loadDashboard]));

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboard();
    setRefreshing(false);
  };

  const familyRows = user?.role === 'parent'
    ? dashboard?.children || []
    : user?.role === 'student' && dashboard?.student
      ? [dashboard]
      : [];
  if (user?.role === 'parent' || user?.role === 'student') {
    return (
      <Page style={styles.page}>
        <View style={styles.topRow}>
          <View style={styles.brandGroup}>
            <View style={[styles.brandMark, { backgroundColor: colors.accent }]}><Text style={[styles.brandLetters, { color: colors.accentText }]}>KP</Text></View>
            <View><Text style={[styles.brandName, { color: colors.text }]}>KIDS PRO</Text><Text style={[styles.brandSub, { color: colors.textMuted }]}>FAMILY PORTAL</Text></View>
          </View>
          <Pressable onPress={toggleMode} accessibilityRole="button" accessibilityLabel={`Switch to ${isDark ? 'light' : 'dark'} mode`} style={[styles.themeToggle, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={{ color: colors.accent, fontSize: 17 }}>{isDark ? '☼' : '◐'}</Text>
            <Text style={[styles.themeLabel, { color: colors.text }]}>{isDark ? 'DARK' : 'LIGHT'}</Text>
          </Pressable>
        </View>
        <View style={styles.titleBlock}>
          <Label color={colors.accent}>{user.role === 'parent' ? 'PARENT CONSOLE' : 'STUDENT CONSOLE'}</Label>
          <Heading style={styles.title}>{user.role === 'parent' ? 'Your family.' : 'Your training.'}</Heading>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>{user.role === 'parent' ? 'Choose a linked student to review their academy progress.' : 'Your academy updates and training progress.'}</Text>
        </View>
        {error ? (
          <View style={[styles.notice, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
            <Symbol color={colors.warning}>!</Symbol>
            <View style={styles.noticeCopy}><Text style={[styles.noticeTitle, { color: colors.text }]}>Could not load academy data</Text><Text style={[styles.noticeBody, { color: colors.textMuted }]}>{error}</Text></View>
          </View>
        ) : null}
        <View style={styles.sectionRow}>
          <View><Label>LINKED PROFILES</Label><Heading style={styles.sectionTitle}>{familyRows.length} {familyRows.length === 1 ? 'student' : 'students'}</Heading></View>
          <Pressable onPress={onRefresh} disabled={refreshing} accessibilityRole="button" accessibilityLabel="Refresh family dashboard">
            <Text style={[styles.refresh, { color: colors.cyan }]}>{refreshing ? 'LOADING…' : '↻  REFRESH'}</Text>
          </Pressable>
        </View>
        {familyRows.map((row) => {
          const student = row.student || row;
          const attendance = row.attendance || {};
          const batches = student.batches || [];
          const firstBatch = batches[0];
          return (
            <Card key={student.id} onPress={() => router.push(`/student/${student.id}`)} style={styles.familyCard} accessibilityLabel={`Open ${student.name}'s profile`}>
              <View style={[styles.familyAvatar, { backgroundColor: colors.surfaceRaised }]}><Text style={[styles.familyAvatarText, { color: colors.accent }]}>{(student.name || 'S').slice(0, 1).toUpperCase()}</Text></View>
              <View style={styles.familyCopy}>
                <Text style={[styles.quickTitle, { color: colors.text }]}>{student.name || 'Student profile'}</Text>
                <Text style={[styles.studentMeta, { color: colors.textMuted }]}>{[student.sport?.name, firstBatch?.name].filter(Boolean).join(' · ') || 'Academy profile'}</Text>
                <Text style={[styles.studentMeta, { color: colors.cyan }]}>{`Attendance ${attendance.percentage ?? 0}%  ·  ${student.status || 'active'}`}</Text>
              </View>
              <Text style={[styles.arrow, { color: colors.textMuted }]}>›</Text>
            </Card>
          );
        })}
        {!familyRows.length && !error ? (
          <Card style={styles.emptyFamily}>
            <Text style={[styles.emptyFamilyTitle, { color: colors.text }]}>{user.role === 'parent' ? 'No linked student profiles yet' : 'Student profile unavailable'}</Text>
            <Text style={[styles.noticeBody, { color: colors.textMuted, textAlign: 'center' }]}>
              {user.role === 'parent' ? 'Ask the academy to link your parent account to your child’s existing student profile.' : 'Ask the academy to link your student account to your student profile.'}
            </Text>
          </Card>
        ) : null}
        <View style={styles.quickRow}>
          <Card onPress={() => router.push('/students')} style={styles.quickCard} accessibilityLabel="Open linked student profiles">
            <Text style={[styles.quickGlyph, { color: colors.cyan }]}>◉</Text><Text style={[styles.quickTitle, { color: colors.text }]}>Profiles</Text><Text style={[styles.quickHint, { color: colors.textMuted }]}>Linked students</Text>
          </Card>
          <Card onPress={() => router.push('/attendance')} style={styles.quickCard} accessibilityLabel="Open attendance updates">
            <Text style={[styles.quickGlyph, { color: colors.accent }]}>✓</Text><Text style={[styles.quickTitle, { color: colors.text }]}>Attendance</Text><Text style={[styles.quickHint, { color: colors.textMuted }]}>Training history</Text>
          </Card>
        </View>
        <Card onPress={() => router.push('/more')} style={styles.scheduleCard} accessibilityLabel="Open family resources">
          <Label color={colors.accent}>FAMILY RESOURCES</Label>
          <Text style={[styles.scheduleTitle, { color: colors.text }]}>Feedback, events and notifications</Text>
          <Text style={[styles.scheduleBody, { color: colors.textMuted }]}>View updates from the academy and contact your student’s team.</Text>
        </Card>
      </Page>
    );
  }

  if (user?.role && user.role !== 'coach') {
    const roleDashboards = {
      super_admin: {
        eyebrow: 'SUPER ADMIN',
        title: 'Academy overview',
        subtitle: 'A live snapshot across the academy.',
        metrics: [
          ['STUDENTS', dashboard?.statistics?.students],
          ['BRANCHES', dashboard?.statistics?.branches],
          ['BATCHES', dashboard?.statistics?.batches],
        ],
      },
      admin: {
        eyebrow: 'ADMIN / PRINCIPAL',
        title: 'Academy overview',
        subtitle: 'A live snapshot for your authorized branches.',
        metrics: [
          ['STUDENTS', dashboard?.statistics?.students],
          ['ENQUIRIES', dashboard?.statistics?.enquiries],
          ['BATCHES', dashboard?.statistics?.batches],
        ],
      },
      sports_in_charge: {
        eyebrow: 'SPORTS IN-CHARGE',
        title: 'Your sports scope',
        subtitle: 'Branch and sport assignments managed by the academy.',
        metrics: [
          ['BRANCHES', dashboard?.branch_count],
          ['SPORTS', dashboard?.sport_count],
          ['BATCHES', dashboard?.batch_count],
        ],
      },
      enquiry_executive: {
        eyebrow: 'ENQUIRY EXECUTIVE',
        title: 'Follow up with families.',
        subtitle: 'Your authorized enquiries and upcoming follow-ups.',
        metrics: [
          ['OPEN ENQUIRIES', dashboard?.statistics?.total],
          ['FOLLOW-UPS', dashboard?.statistics?.follow_up_pending],
          ['CONVERTED', dashboard?.statistics?.converted],
        ],
      },
    };
    const roleDashboard = roleDashboards[user.role];
    if (roleDashboard) {
      return (
        <Page style={styles.page}>
          <View style={styles.topRow}>
            <View style={styles.brandGroup}>
              <View style={[styles.brandMark, { backgroundColor: colors.accent }]}><Text style={[styles.brandLetters, { color: colors.accentText }]}>KP</Text></View>
              <View><Text style={[styles.brandName, { color: colors.text }]}>KIDS PRO</Text><Text style={[styles.brandSub, { color: colors.textMuted }]}>{roleDashboard.eyebrow}</Text></View>
            </View>
            <Pressable onPress={toggleMode} accessibilityRole="button" accessibilityLabel={`Switch to ${isDark ? 'light' : 'dark'} mode`} style={[styles.themeToggle, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={{ color: colors.accent, fontSize: 17 }}>{isDark ? '☼' : '◐'}</Text>
              <Text style={[styles.themeLabel, { color: colors.text }]}>{isDark ? 'DARK' : 'LIGHT'}</Text>
            </Pressable>
          </View>
          <View style={styles.titleBlock}>
            <Label color={colors.accent}>{roleDashboard.eyebrow}</Label>
            <Heading style={styles.title}>{roleDashboard.title}</Heading>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>{roleDashboard.subtitle}</Text>
          </View>
          {error ? (
            <View style={[styles.notice, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
              <Symbol color={colors.warning}>!</Symbol>
              <View style={styles.noticeCopy}>
                <Text style={[styles.noticeTitle, { color: colors.text }]}>Could not load your workspace</Text>
                <Text style={[styles.noticeBody, { color: colors.textMuted }]}>{error}</Text>
              </View>
            </View>
          ) : null}
          <View style={styles.metricsGrid}>
            {roleDashboard.metrics.map(([label, value], index) => (
              <Metric key={label} label={label} value={dashboard ? value ?? 0 : '—'} note="From the academy API" accent={index === 1 ? colors.cyan : undefined} />
            ))}
          </View>
          {user.role === 'sports_in_charge' && dashboard?.assignments?.length ? (
            <View style={styles.section}>
              <Label>YOUR ASSIGNMENTS</Label>
              {dashboard.assignments.map((assignment, index) => (
                <Card key={`${assignment.branch_id}-${assignment.sport_id}-${index}`} style={styles.scheduleCard}>
                  <Text style={[styles.quickTitle, { color: colors.text }]}>{assignment.sport_name}</Text>
                  <Text style={[styles.scheduleBody, { color: colors.textMuted }]}>{assignment.branch_name}</Text>
                </Card>
              ))}
            </View>
          ) : null}
          {user.role === 'enquiry_executive' && dashboard?.today_follow_ups?.length ? (
            <View style={styles.section}>
              <Label>FOLLOW-UPS DUE TODAY</Label>
              {dashboard.today_follow_ups.slice(0, 5).map((followUp) => (
                <Card key={followUp.id} style={styles.scheduleCard}>
                  <Text style={[styles.quickTitle, { color: colors.text }]}>{followUp.enquiry?.student_name || 'Family follow-up'}</Text>
                  <Text style={[styles.scheduleBody, { color: colors.textMuted }]}>{followUp.notes || followUp.follow_up_at || 'Scheduled contact'}</Text>
                </Card>
              ))}
            </View>
          ) : null}
          <Card onPress={() => router.push('/more')} style={styles.scheduleCard} accessibilityLabel="Open authorized academy modules">
            <Label color={colors.accent}>YOUR WORKSPACE</Label>
            <Text style={[styles.scheduleTitle, { color: colors.text }]}>Open your authorized modules</Text>
            <Text style={[styles.scheduleBody, { color: colors.textMuted }]}>Access is enforced by your website account permissions.</Text>
          </Card>
          <Pressable onPress={onRefresh} disabled={refreshing} accessibilityRole="button" accessibilityLabel="Refresh role dashboard">
            <Text style={[styles.refresh, { color: colors.cyan }]}>{refreshing ? 'LOADING…' : '↻  REFRESH'}</Text>
          </Pressable>
        </Page>
      );
    }
  }

  return (
    <Page style={styles.page}>
      <View style={styles.topRow}>
        <View style={styles.brandGroup}>
          <View style={[styles.brandMark, { backgroundColor: colors.accent }]}><Text style={[styles.brandLetters, { color: colors.accentText }]}>KP</Text></View>
          <View>
            <Text style={[styles.brandName, { color: colors.text }]}>KIDS PRO</Text>
            <Text style={[styles.brandSub, { color: colors.textMuted }]}>SPORTS ACADEMY</Text>
          </View>
        </View>
        <Pressable onPress={toggleMode} accessibilityRole="button" accessibilityLabel={`Switch to ${isDark ? 'light' : 'dark'} mode`} style={[styles.themeToggle, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={{ color: colors.accent, fontSize: 17 }}>{isDark ? '☼' : '◐'}</Text>
          <Text style={[styles.themeLabel, { color: colors.text }]}>{isDark ? 'DARK' : 'LIGHT'}</Text>
        </Pressable>
      </View>

      <View style={styles.titleBlock}>
        <Label color={colors.accent}>COACH CONSOLE  /  TODAY</Label>
        <Heading style={styles.title}>Good to see you.</Heading>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>Your team’s day starts here.</Text>
      </View>

      <Card style={[styles.hero, { borderColor: colors.border, backgroundColor: colors.surface }]}>
        <View style={styles.heroTop}>
          <View>
            <Label color={colors.accent}>NEXT ON THE FIELD</Label>
            <Text style={[styles.heroTitle, { color: colors.text }]}>Training session</Text>
          </View>
          <View style={[styles.livePill, { backgroundColor: colors.surfaceRaised }]}>
            <View style={[styles.liveDot, { backgroundColor: dashboard ? colors.success : colors.warning }]} />
            <Text style={[styles.liveText, { color: colors.textMuted }]}>
              {dashboard ? 'API ONLINE' : error ? 'API OFFLINE' : apiConfig.isConfigured ? 'CONNECTING' : 'PREVIEW'}
            </Text>
          </View>
        </View>
        <Text style={[styles.heroBody, { color: colors.textMuted }]}>Connect the academy server to see today’s schedule, batches, and live team stats.</Text>
        <View style={styles.heroActions}>
          <ActionButton title="TAKE ATTENDANCE  →" onPress={() => router.push('/attendance')} style={styles.heroButton} />
          <Pressable onPress={() => router.push('/more')} style={styles.heroSecondary}>
            <Text style={[styles.heroSecondaryText, { color: colors.text }]}>Explore modules</Text>
          </Pressable>
        </View>
      </Card>

      <View style={styles.sectionRow}>
        <View><Label>ACADEMY SNAPSHOT</Label><Heading style={styles.sectionTitle}>Live overview</Heading></View>
        <Pressable onPress={onRefresh} disabled={refreshing} accessibilityRole="button" accessibilityLabel="Refresh dashboard">
          <Text style={[styles.refresh, { color: colors.cyan }]}>{refreshing ? 'LOADING…' : '↻  REFRESH'}</Text>
        </Pressable>
      </View>

      {(!apiConfig.isConfigured || error) && (
        <View style={[styles.notice, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
          <Symbol color={colors.warning}>!</Symbol>
          <View style={styles.noticeCopy}>
            <Text style={[styles.noticeTitle, { color: colors.text }]}>
              {error ? 'Could not connect to the academy server' : 'Academy data isn’t connected'}
            </Text>
            <Text style={[styles.noticeBody, { color: colors.textMuted }]}>
              {error || 'No student or attendance data is being shown. Configure the API URL to load live records.'}
            </Text>
          </View>
        </View>
      )}

      <View style={styles.metricsGrid}>
        <Metric label="STUDENTS" value={dashboard?.assigned_students ?? '—'} note="Assigned to you" />
        <Metric label="PRESENT" value={dashboard?.present_today ?? '—'} note="Today’s check-in" accent={colors.cyan} />
        <Metric label="ASSESSMENTS" value={dashboard?.pending_assessments ?? '—'} note="Waiting to review" accent={colors.warning} />
      </View>

      <View style={styles.sectionRow}>
        <View><Label>YOUR WORKSPACE</Label><Heading style={styles.sectionTitle}>Quick access</Heading></View>
      </View>
      <View style={styles.quickRow}>
        <Card onPress={() => router.push('/students')} style={styles.quickCard} accessibilityLabel="Open students">
          <Text style={[styles.quickGlyph, { color: colors.cyan }]}>◉</Text>
          <Text style={[styles.quickTitle, { color: colors.text }]}>Students</Text>
          <Text style={[styles.quickHint, { color: colors.textMuted }]}>Roster & profiles</Text>
        </Card>
        <Card onPress={() => router.push('/attendance')} style={styles.quickCard} accessibilityLabel="Open attendance">
          <Text style={[styles.quickGlyph, { color: colors.accent }]}>✓</Text>
          <Text style={[styles.quickTitle, { color: colors.text }]}>Attendance</Text>
          <Text style={[styles.quickHint, { color: colors.textMuted }]}>Sessions & history</Text>
        </Card>
      </View>

      <Card style={styles.scheduleCard}>
        <View style={styles.scheduleHeader}>
          <Label color={colors.accent}>ON THE TRAINING PLAN</Label>
          <Text style={[styles.chevron, { color: colors.textMuted }]}>↗</Text>
        </View>
        <Text style={[styles.scheduleTitle, { color: colors.text }]}>{dashboard?.next_session?.title || 'No session loaded yet'}</Text>
        <Text style={[styles.scheduleBody, { color: colors.textMuted }]}>{dashboard?.next_session?.starts_at ? formatDateTime(dashboard.next_session.starts_at) : 'Connect the server to load your assigned schedule.'}</Text>
      </Card>

      <Text style={[styles.footerNote, { color: colors.textMuted }]}>KPSA STAFF APP  ·  {apiConfig.isConfigured ? 'CONNECTED MODE' : 'DESIGN PREVIEW'}</Text>
    </Page>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: 7 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandGroup: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandMark: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  brandLetters: { fontSize: 13, fontWeight: '900', letterSpacing: -0.5 },
  brandName: { fontSize: 13, fontWeight: '900', letterSpacing: 1.2 },
  brandSub: { fontSize: 8, fontWeight: '700', letterSpacing: 1.15, marginTop: 2 },
  themeToggle: { borderWidth: 1, borderRadius: 100, paddingHorizontal: 12, height: 38, flexDirection: 'row', alignItems: 'center', gap: 7 },
  themeLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 0.7 },
  titleBlock: { gap: 7, marginTop: 12 },
  title: { fontSize: 30 },
  subtitle: { fontSize: 14 },
  hero: { borderColor: '#405147', backgroundColor: '#182020', padding: 18 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  heroTitle: { fontSize: 23, fontWeight: '800', letterSpacing: -0.5, marginTop: 6 },
  livePill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 100 },
  liveDot: { width: 6, height: 6, borderRadius: 10 },
  liveText: { fontSize: 8, fontWeight: '800', letterSpacing: 0.7 },
  heroBody: { fontSize: 13, lineHeight: 19, marginTop: 10, maxWidth: 280 },
  heroActions: { marginTop: 16, gap: 11 },
  heroButton: { alignSelf: 'flex-start' },
  heroSecondary: { alignSelf: 'flex-start', paddingVertical: 5 },
  heroSecondaryText: { fontSize: 12, fontWeight: '700' },
  sectionRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 3 },
  section: { gap: 10 },
  sectionTitle: { fontSize: 20, marginTop: 5 },
  refresh: { fontSize: 10, fontWeight: '900', letterSpacing: 0.6, paddingBottom: 4 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 11, padding: 13, borderWidth: 1, borderRadius: 15 },
  noticeCopy: { flex: 1, gap: 4 },
  noticeTitle: { fontSize: 12, fontWeight: '800' },
  noticeBody: { fontSize: 11, lineHeight: 16 },
  metricsGrid: { flexDirection: 'row', gap: 9 },
  metric: { flex: 1, borderWidth: 1, borderRadius: 17, padding: 12, minHeight: 117 },
  metricDot: { width: 7, height: 7, borderRadius: 4, marginBottom: 9 },
  metricValue: { fontSize: 27, fontWeight: '900', letterSpacing: -0.8 },
  metricLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 0.7, marginTop: 5 },
  metricNote: { fontSize: 9, marginTop: 4 },
  quickRow: { flexDirection: 'row', gap: 10 },
  familyCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13 },
  familyCopy: { flex: 1, gap: 5 },
  familyAvatar: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  familyAvatarText: { fontSize: 16, fontWeight: '900' },
  emptyFamily: { alignItems: 'center', gap: 9, paddingVertical: 24 },
  emptyFamilyTitle: { fontSize: 15, fontWeight: '800', textAlign: 'center' },
  quickCard: { flex: 1, minHeight: 123, justifyContent: 'center', gap: 6 },
  quickGlyph: { fontSize: 20, fontWeight: '900' },
  quickTitle: { fontSize: 14, fontWeight: '800' },
  quickHint: { fontSize: 10 },
  scheduleCard: { gap: 6 },
  scheduleHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chevron: { fontSize: 15, fontWeight: '800' },
  scheduleTitle: { fontSize: 15, fontWeight: '800', marginTop: 4 },
  scheduleBody: { fontSize: 12, lineHeight: 18 },
  footerNote: { textAlign: 'center', fontSize: 9, letterSpacing: 1.2, fontWeight: '700', paddingVertical: 8 },
});
