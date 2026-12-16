import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { ActionButton, AttendanceRing, Card, Heading, Label, Page, StatCard, Symbol } from '../../components/UI';
import { useTheme } from '../../theme/ThemeContext';
import { apiConfig, fetchDashboard, getSessionUser } from '../../services/api';
import { formatDateTime } from '../../utils/dateFormat';

function Metric({ label, value, note, accent }) {
  return <StatCard label={label} value={value} note={note} accent={accent} />;
}

export default function DashboardScreen() {
  const { colors, isDark, toggleMode } = useTheme();
  const [dashboard, setDashboard] = useState(null);
  const [user, setUser] = useState(null);
  const [selectedFamilyId, setSelectedFamilyId] = useState('');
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

  const familyRows = user?.role === 'parent' ? dashboard?.children || [] : [];
  const selectedFamilyRow = familyRows.find((row) => String((row.student || row).id) === selectedFamilyId) || familyRows[0];
  const selectedChild = selectedFamilyRow?.student || selectedFamilyRow;
  const selectedAttendance = selectedFamilyRow?.attendance || {};
  const selectedSchedules = selectedFamilyRow?.shared_records?.training_schedules || [];
  const selectedNextSession = selectedSchedules.find((session) => session.occurrence_starts_at || session.starts_at);
  const selectedAssessments = selectedFamilyRow?.assessments || selectedChild?.assessments || [];
  const selectedPerformance = selectedFamilyRow?.performance?.percentage ?? selectedChild?.performance?.percentage;
  const assignedBatches = dashboard?.batches || [];
  const assignedSports = [...new Set(assignedBatches.map((batch) => batch.sport?.name).filter(Boolean))];
  const assignedBranches = [...new Set(assignedBatches.map((batch) => batch.branch?.name).filter(Boolean))];
  const coachInfo = [
    assignedSports.length ? `Sports: ${assignedSports.join(', ')}` : '',
    assignedBranches.length ? `Branches: ${assignedBranches.join(', ')}` : '',
  ].filter(Boolean).join(' · ');
  const pendingCoachActions = [
    { label: 'Attendance needs submitting', count: dashboard?.attendance_pending, route: '/attendance', action: 'REVIEW ATTENDANCE' },
    { label: 'Assessments waiting for review', count: dashboard?.pending_assessments, route: '/module/performance', action: 'REVIEW ASSESSMENTS' },
  ].filter((item) => Number.isFinite(Number(item.count)) && Number(item.count) > 0);
  if (user?.role === 'parent') {
    return (
      <Page style={styles.page}>
        <View style={styles.topRow}>
          <View style={styles.brandGroup}>
            <View style={[styles.brandMark, { backgroundColor: colors.highlight }]}><Text style={[styles.brandLetters, { color: colors.highlightText }]}>KP</Text></View>
            <View><Text style={[styles.brandName, { color: colors.text }]}>KIDS PRO</Text><Text style={[styles.brandSub, { color: colors.textMuted }]}>FAMILY PORTAL</Text></View>
          </View>
          <View style={styles.headerActions}>
            <Pressable onPress={() => router.push('/module/notifications')} accessibilityRole="button" accessibilityLabel="Open notifications" style={[styles.headerIconButton, { backgroundColor: colors.surface, borderColor: colors.border }]}><Text style={{ color: colors.accent, fontSize: 17 }}>♧</Text></Pressable>
            <Pressable onPress={toggleMode} accessibilityRole="button" accessibilityLabel={`Switch to ${isDark ? 'light' : 'dark'} mode`} style={[styles.themeToggle, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={{ color: colors.accent, fontSize: 17 }}>{isDark ? '☼' : '◐'}</Text>
              <Text style={[styles.themeLabel, { color: colors.text }]}>{isDark ? 'DARK' : 'LIGHT'}</Text>
            </Pressable>
          </View>
        </View>
        <View style={[styles.parentGreeting, { backgroundColor: colors.hero }]}>
          <Label color={colors.highlight}>PARENT DASHBOARD</Label>
          <Heading style={[styles.parentGreetingTitle, { color: colors.heroText }]}>Welcome, {user?.name?.split(' ')[0] || 'family'}.</Heading>
          <Text style={[styles.subtitle, { color: colors.heroMuted }]}>Every practice brings them closer to their next win.</Text>
        </View>
        {error ? (
          <View style={[styles.notice, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
            <Symbol color={colors.warning}>!</Symbol>
            <View style={styles.noticeCopy}><Text style={[styles.noticeTitle, { color: colors.text }]}>Could not load academy data</Text><Text style={[styles.noticeBody, { color: colors.textMuted }]}>{error}</Text></View>
          </View>
        ) : null}
        <View style={styles.sectionRow}>
          <View><Label>YOUR TEAM</Label><Heading style={styles.sectionTitle}>{familyRows.length} {familyRows.length === 1 ? 'student' : 'students'}</Heading></View>
          <Pressable onPress={onRefresh} disabled={refreshing} accessibilityRole="button" accessibilityLabel="Refresh family dashboard" style={styles.refreshButton}>
            <Text style={[styles.refresh, { color: colors.cyan }]}>{refreshing ? 'LOADING…' : '↻  REFRESH'}</Text>
          </Pressable>
        </View>
        {familyRows.length > 1 ? (
          <View style={styles.familyPicker}>
            {familyRows.map((row) => {
              const student = row.student || row;
              const active = String(student.id) === String(selectedChild?.id);
              return (
                <Pressable key={student.id} onPress={() => setSelectedFamilyId(String(student.id))} accessibilityRole="button" accessibilityState={{ selected: active }} style={[styles.familyChip, { backgroundColor: active ? colors.accent : colors.surface, borderColor: active ? colors.accent : colors.border }]}>
                  <Text numberOfLines={1} style={{ color: active ? colors.accentText : colors.text, fontSize: 11, fontWeight: '800' }}>{student.name || 'Student'}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        {selectedChild ? (
          <Card onPress={() => router.push(`/student/${selectedChild.id}`)} style={[styles.familyCard, { borderLeftColor: colors.highlight }]} accessibilityLabel={`Open ${selectedChild.name || 'student'} profile`}>
            <View style={styles.familyProfile}>
              <View style={[styles.familyAvatar, { backgroundColor: colors.surfaceRaised }]}><Text style={[styles.familyAvatarText, { color: colors.cyan }]}>{(selectedChild.name || 'S').slice(0, 1).toUpperCase()}</Text></View>
              <View style={styles.familyCopy}>
                <Text style={[styles.quickTitle, { color: colors.text }]}>{selectedChild.name || 'Student profile'}</Text>
                <Text style={[styles.studentMeta, { color: colors.textMuted }]}>{[selectedChild.sport?.name || selectedChild.sport, selectedChild.batches?.[0]?.name].filter(Boolean).join(' · ') || 'Academy profile'}</Text>
              </View>
              <Text style={[styles.arrow, { color: colors.textMuted }]}>›</Text>
            </View>
            <View style={[styles.familySummary, { borderTopColor: colors.border }]}>
              <AttendanceRing value={selectedAttendance.percentage} size={88} />
              <View style={styles.familyMetrics}>
                <Label>ATTENDANCE RECORD</Label>
                <Text style={[styles.familyMetricValue, { color: colors.text }]}>{selectedAttendance.present ?? '—'} <Text style={[styles.familyMetricNote, { color: colors.textMuted }]}>present</Text></Text>
                <Text style={[styles.familyMetricNote, { color: colors.textMuted }]}>{selectedAttendance.marked == null ? 'Session count not available' : `of ${selectedAttendance.marked} marked sessions`}</Text>
                {selectedPerformance != null ? <Text style={[styles.familyMetricNote, { color: colors.cyan }]}>Performance · {selectedPerformance}%</Text> : null}
              </View>
            </View>
          </Card>
        ) : null}
        {!familyRows.length && !error ? (
          <Card style={styles.emptyFamily}>
            <Text style={[styles.emptyFamilyTitle, { color: colors.text }]}>No linked student profiles yet</Text>
            <Text style={[styles.noticeBody, { color: colors.textMuted, textAlign: 'center' }]}>
              Ask the academy to link your parent account to your child’s existing student profile.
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
        <View style={styles.section}>
          <View style={styles.sectionRow}><View><Label>ON THE CALENDAR</Label><Heading style={styles.sectionTitle}>Next training</Heading></View><Pressable onPress={() => router.push('/schedule')} accessibilityRole="button" style={styles.refreshButton}><Text style={[styles.refresh, { color: colors.cyan }]}>SCHEDULE  ›</Text></Pressable></View>
          <Card style={styles.scheduleCard}>
            <Label color={colors.accent}>{selectedNextSession?.title || 'TRAINING SESSION'}</Label>
            <Text style={[styles.scheduleTitle, { color: colors.text }]}>{selectedNextSession ? (selectedChild?.batches || []).find((batch) => String(batch.id) === String(selectedNextSession.batch_id))?.name || 'Training' : 'No upcoming training available'}</Text>
            <Text style={[styles.scheduleBody, { color: colors.textMuted }]}>{selectedNextSession ? `${formatDateTime(selectedNextSession.occurrence_starts_at || selectedNextSession.starts_at)}${selectedNextSession.occurrence_venue || selectedNextSession.venue ? ` · ${selectedNextSession.occurrence_venue || selectedNextSession.venue}` : ''}` : 'Published sessions for this linked student will appear here.'}</Text>
          </Card>
        </View>
        {selectedAssessments.length ? (
          <View style={styles.section}>
            <View style={styles.sectionRow}><View><Label>ATHLETE DEVELOPMENT</Label><Heading style={styles.sectionTitle}>Recent performance</Heading></View><Pressable onPress={() => router.push('/progress')} accessibilityRole="button" style={styles.refreshButton}><Text style={[styles.refresh, { color: colors.cyan }]}>VIEW ALL  ›</Text></Pressable></View>
            <View style={styles.performanceRow}>
              {selectedAssessments.slice(0, 2).map((assessment) => (
                <Card key={assessment.id} style={styles.performanceCard}>
                  <Label>{String(assessment.assessment_type || 'ASSESSMENT').replace(/_/g, ' ')}</Label>
                  <Text style={[styles.performanceScore, { color: colors.accent }]}>{assessment.total_score ?? '—'}<Text style={[styles.performanceMaximum, { color: colors.textMuted }]}> / {assessment.max_score ?? '—'}</Text></Text>
                  <Text style={[styles.studentMeta, { color: colors.textMuted }]}>{assessment.assessed_at ? formatDateTime(assessment.assessed_at) : 'Recorded assessment'}</Text>
                </Card>
              ))}
            </View>
          </View>
        ) : null}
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
              <View style={[styles.brandMark, { backgroundColor: colors.highlight }]}><Text style={[styles.brandLetters, { color: colors.highlightText }]}>KP</Text></View>
              <View><Text style={[styles.brandName, { color: colors.text }]}>KIDS PRO</Text><Text style={[styles.brandSub, { color: colors.textMuted }]}>{roleDashboard.eyebrow}</Text></View>
            </View>
            <View style={styles.headerActions}>
              <Pressable onPress={() => router.push('/module/notifications')} accessibilityRole="button" accessibilityLabel="Open notifications" style={[styles.headerIconButton, { backgroundColor: colors.surface, borderColor: colors.border }]}><Text style={{ color: colors.accent, fontSize: 17 }}>♧</Text></Pressable>
              <Pressable onPress={toggleMode} accessibilityRole="button" accessibilityLabel={`Switch to ${isDark ? 'light' : 'dark'} mode`} style={[styles.themeToggle, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={{ color: colors.accent, fontSize: 17 }}>{isDark ? '☼' : '◐'}</Text>
                <Text style={[styles.themeLabel, { color: colors.text }]}>{isDark ? 'DARK' : 'LIGHT'}</Text>
              </Pressable>
            </View>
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
              <Metric key={label} label={label} value={dashboard ? value ?? '—' : '—'} note="From the academy API" accent={index === 1 ? colors.cyan : undefined} />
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
          <Pressable onPress={onRefresh} disabled={refreshing} accessibilityRole="button" accessibilityLabel="Refresh role dashboard" style={styles.refreshButton}>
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
          <View style={[styles.brandMark, { backgroundColor: colors.highlight }]}><Text style={[styles.brandLetters, { color: colors.highlightText }]}>KP</Text></View>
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
        <Label color={colors.cyan}>COACH CONSOLE  /  TODAY</Label>
        <Heading style={styles.title}>Ready for the next win?</Heading>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>Your team, sessions and progress—together in one place.</Text>
      </View>

      <Card style={[styles.hero, { borderColor: colors.hero, backgroundColor: colors.hero }]}>
        <View style={styles.heroTop}>
          <View>
            <Label color={colors.highlight}>COACH PROFILE</Label>
            <Text style={[styles.heroTitle, { color: colors.heroText }]}>Welcome, {user?.name || 'Coach'}.</Text>
          </View>
          <View style={styles.livePill}>
            <View style={[styles.liveDot, { backgroundColor: dashboard ? colors.success : colors.warning }]} />
            <Text style={[styles.liveText, { color: colors.heroMuted }]}>
              {dashboard ? 'API ONLINE' : error ? 'API OFFLINE' : apiConfig.isConfigured ? 'CONNECTING' : 'PREVIEW'}
            </Text>
          </View>
        </View>
        <Text style={[styles.heroBody, { color: colors.heroMuted }]}>
          {coachInfo ? `${coachInfo}\n` : ''}
          {dashboard?.next_session?.starts_at
            ? `Next session: ${dashboard.next_session.title || 'Training session'} · ${formatDateTime(dashboard.next_session.starts_at)}${dashboard.next_session.venue ? ` · ${dashboard.next_session.venue}` : ''}`
            : error || !apiConfig.isConfigured
              ? 'Connect to your academy workspace to see upcoming sessions and live team stats.'
              : 'No upcoming session is published yet. Your assigned training plan will appear here.'}
        </Text>
        <View style={styles.heroActions}>
          <ActionButton title="TAKE ATTENDANCE  →" onPress={() => router.push('/attendance')} style={styles.heroButton} />
          <Pressable onPress={() => router.push('/more')} style={styles.heroSecondary}>
            <Text style={[styles.heroSecondaryText, { color: colors.heroText }]}>Explore modules</Text>
          </Pressable>
        </View>
      </Card>

      <View style={styles.sectionRow}>
        <View><Label>ACADEMY SNAPSHOT</Label><Heading style={styles.sectionTitle}>Live overview</Heading></View>
        <Pressable onPress={onRefresh} disabled={refreshing} accessibilityRole="button" accessibilityLabel="Refresh dashboard" style={styles.refreshButton}>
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
        <Metric label="TODAY'S CLASSES" value={dashboard?.today_scheduled_classes ?? '—'} note="Scheduled" accent={colors.cyan} />
        <Metric label="COMPLETED" value={dashboard?.classes_completed ?? '—'} note="Classes finished" accent={colors.success} />
        <Metric label="ATTENDANCE PENDING" value={dashboard?.attendance_pending ?? '—'} note="Needs submission" accent={colors.warning} />
        <Metric label="ACTIVE DIET" value={dashboard?.active_diet_plans ?? '—'} note="Published or assigned" accent={colors.success} />
        <Metric label="TRAINING" value={dashboard?.active_training_plans ?? '—'} note="Current schedules" accent={colors.cyan} />
        <Metric label="ABSENT" value={dashboard?.absent_today ?? '—'} note="Today's absence" accent={colors.warning} />
      </View>

      {pendingCoachActions.length ? (
        <View style={styles.section}>
          <View style={styles.sectionRow}><View><Label>COACH ACTIONS</Label><Heading style={styles.sectionTitle}>Needs attention</Heading></View></View>
          {pendingCoachActions.map((item) => (
            <Card key={item.action} onPress={() => router.push(item.route)} style={styles.pendingAction} accessibilityLabel={item.action}>
              <View style={[styles.pendingCount, { backgroundColor: colors.surfaceRaised }]}><Text style={[styles.pendingCountText, { color: colors.accent }]}>{item.count}</Text></View>
              <Text style={[styles.pendingLabel, { color: colors.text }]}>{item.label}</Text>
              <Text style={[styles.pendingArrow, { color: colors.cyan }]}>›</Text>
            </Card>
          ))}
        </View>
      ) : null}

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
        <Card onPress={() => router.push('/diet-plans')} style={styles.quickCard} accessibilityLabel="Open Diet Plans">
          <Text style={[styles.quickGlyph, { color: colors.success }]}>◌</Text>
          <Text style={[styles.quickTitle, { color: colors.text }]}>Diet Plans</Text>
          <Text style={[styles.quickHint, { color: colors.textMuted }]}>Diet & training</Text>
        </Card>
      </View>

      <Card style={styles.scheduleCard}>
        <View style={styles.scheduleHeader}>
          <Label color={colors.accent}>ON THE TRAINING PLAN</Label>
          <Text style={[styles.chevron, { color: colors.textMuted }]}>↗</Text>
        </View>
        <Text style={[styles.scheduleTitle, { color: colors.text }]}>{dashboard?.next_session?.title || 'No session loaded yet'}</Text>
        <Text style={[styles.scheduleBody, { color: colors.textMuted }]}>{dashboard?.next_session?.starts_at ? formatDateTime(dashboard.next_session.starts_at) : 'Connect the server to load your assigned schedule.'}</Text>
        {[dashboard?.next_session?.batch?.name || dashboard?.next_session?.batch_name, dashboard?.next_session?.sport?.name || dashboard?.next_session?.sport_name, dashboard?.next_session?.branch?.name || dashboard?.next_session?.branch_name, dashboard?.next_session?.venue].filter(Boolean).length ? (
          <Text style={[styles.scheduleBody, { color: colors.textMuted }]}>
            {[dashboard?.next_session?.batch?.name || dashboard?.next_session?.batch_name, dashboard?.next_session?.sport?.name || dashboard?.next_session?.sport_name, dashboard?.next_session?.branch?.name || dashboard?.next_session?.branch_name, dashboard?.next_session?.venue].filter(Boolean).join(' · ')}
          </Text>
        ) : null}
      </Card>

      {dashboard?.recent_attendance?.length ? (
        <View style={styles.section}>
          <Label>RECENT ATTENDANCE</Label>
          {dashboard.recent_attendance.slice(0, 5).map((record) => (
            <Card key={record.id} style={styles.scheduleCard}>
              <Text style={[styles.quickTitle, { color: colors.text }]}>{record.student?.name || 'Student'}</Text>
              <Text style={[styles.scheduleBody, { color: colors.textMuted }]}>
                {record.status?.toUpperCase()} · {record.batch?.name || 'Batch'} · {formatDateTime(record.submitted_at || record.updated_at)}
              </Text>
            </Card>
          ))}
        </View>
      ) : null}

      <Text style={[styles.footerNote, { color: colors.textMuted }]}>KPSA STAFF APP  ·  {apiConfig.isConfigured ? 'CONNECTED MODE' : 'DESIGN PREVIEW'}</Text>
    </Page>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: 7 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandGroup: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandMark: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', shadowColor: '#092653', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.1, shadowRadius: 7, elevation: 2 },
  brandLetters: { fontSize: 13, fontWeight: '900', letterSpacing: -0.5 },
  brandName: { fontSize: 13, fontWeight: '900', letterSpacing: 1.2 },
  brandSub: { fontSize: 8, fontWeight: '700', letterSpacing: 1.15, marginTop: 2 },
  themeToggle: { borderWidth: 1, borderRadius: 100, paddingHorizontal: 12, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  headerIconButton: { width: 44, height: 44, borderWidth: 1, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  parentGreeting: { borderRadius: 23, padding: 18, gap: 7, marginTop: 4 },
  parentGreetingTitle: { fontSize: 27, lineHeight: 33 },
  themeLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 0.7 },
  titleBlock: { gap: 8, marginTop: 14 },
  title: { fontSize: 32, lineHeight: 38 },
  subtitle: { fontSize: 13, lineHeight: 19 },
  hero: { padding: 20, borderRadius: 24, overflow: 'hidden', minHeight: 205, borderWidth: 0 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  heroTitle: { fontSize: 25, lineHeight: 30, fontWeight: '900', letterSpacing: -0.8, marginTop: 7, maxWidth: 225 },
  livePill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 100, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', backgroundColor: 'rgba(255,255,255,0.08)' },
  liveDot: { width: 6, height: 6, borderRadius: 10 },
  liveText: { fontSize: 8, fontWeight: '800', letterSpacing: 0.7 },
  heroBody: { fontSize: 12, lineHeight: 18, marginTop: 11, maxWidth: 290 },
  heroActions: { marginTop: 15, gap: 9 },
  heroButton: { alignSelf: 'flex-start' },
  heroSecondary: { alignSelf: 'flex-start', paddingVertical: 5 },
  heroSecondaryText: { fontSize: 12, fontWeight: '700' },
  sectionRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 3 },
  section: { gap: 10 },
  sectionTitle: { fontSize: 20, marginTop: 5 },
  refreshButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  refresh: { fontSize: 10, fontWeight: '900', letterSpacing: 0.6 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 11, padding: 13, borderWidth: 1, borderRadius: 15 },
  noticeCopy: { flex: 1, gap: 4 },
  noticeTitle: { fontSize: 12, fontWeight: '800' },
  noticeBody: { fontSize: 11, lineHeight: 16 },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 9 },
  quickRow: { flexDirection: 'row', gap: 10 },
  familyCard: { flexDirection: 'column', alignItems: 'stretch', gap: 12, padding: 14, borderLeftWidth: 3 },
  familyPicker: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  familyChip: { minHeight: 44, maxWidth: '100%', justifyContent: 'center', borderWidth: 1, borderRadius: 13, paddingHorizontal: 13 },
  familyProfile: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  familySummary: { width: '100%', borderTopWidth: 1, paddingTop: 14, flexDirection: 'row', alignItems: 'center', gap: 14 },
  familyMetrics: { flex: 1, gap: 5 },
  familyMetricValue: { fontSize: 18, lineHeight: 24, fontWeight: '900' },
  familyMetricNote: { fontSize: 10, lineHeight: 15, fontWeight: '600' },
  performanceRow: { flexDirection: 'row', gap: 9 },
  performanceCard: { flex: 1, minWidth: 0, gap: 7, padding: 13 },
  performanceScore: { fontSize: 23, fontWeight: '900' },
  performanceMaximum: { fontSize: 12, fontWeight: '700' },
  familyCopy: { flex: 1, gap: 5 },
  familyAvatar: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  familyAvatarText: { fontSize: 16, fontWeight: '900' },
  emptyFamily: { alignItems: 'center', gap: 9, paddingVertical: 24 },
  emptyFamilyTitle: { fontSize: 15, fontWeight: '800', textAlign: 'center' },
  quickCard: { flex: 1, minHeight: 116, justifyContent: 'center', gap: 7, borderRadius: 18 },
  quickGlyph: { fontSize: 20, fontWeight: '900' },
  quickTitle: { fontSize: 14, fontWeight: '800' },
  quickHint: { fontSize: 10 },
  scheduleCard: { gap: 6 },
  pendingAction: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, minHeight: 62 },
  pendingCount: { minWidth: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  pendingCountText: { fontSize: 13, fontWeight: '900' },
  pendingLabel: { flex: 1, fontSize: 11, fontWeight: '800' },
  pendingArrow: { fontSize: 22, fontWeight: '700' },
  scheduleHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chevron: { fontSize: 15, fontWeight: '800' },
  scheduleTitle: { fontSize: 15, fontWeight: '800', marginTop: 4 },
  scheduleBody: { fontSize: 12, lineHeight: 18 },
  footerNote: { textAlign: 'center', fontSize: 9, letterSpacing: 1.2, fontWeight: '700', paddingVertical: 8 },
});
