import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Card, Heading, Label, Page } from '../../components/UI';
import { useNotifications } from '../../components/NotificationProvider';
import { useTheme } from '../../theme/ThemeContext';
import { apiConfig, fetchAttendanceStudents, fetchBatches, fetchDashboard, getSessionUser, submitAttendance } from '../../services/api';
import { formatDate, getLocalDateString } from '../../utils/dateFormat';

function rowsFrom(payload, key) {
  const value = payload?.data?.data || payload?.data?.[key] || payload?.[key] || payload?.data || [];
  return Array.isArray(value) ? value : [];
}

export default function AttendanceScreen() {
  const { colors } = useTheme();
  const notify = useNotifications();
  const { batchId: requestedBatchId } = useLocalSearchParams();
  const initialBatchId = Array.isArray(requestedBatchId) ? requestedBatchId[0] : requestedBatchId;
  const [batches, setBatches] = useState([]);
  const [batchId, setBatchId] = useState(initialBatchId || '');
  const selectedBatch = batches.find((batch) => String(batch.id) === batchId);
  const [students, setStudents] = useState([]);
  const [statuses, setStatuses] = useState({});
  const [user, setUser] = useState(null);
  const [accountLoaded, setAccountLoaded] = useState(false);
  const [familyRows, setFamilyRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const date = getLocalDateString();

  useFocusEffect(useCallback(() => {
    let active = true;
    if (!apiConfig.isConfigured) return undefined;
    const load = async () => {
      try {
        const currentUser = await getSessionUser();
        if (!active) return;
        setUser(currentUser);
        setAccountLoaded(true);
        if (currentUser?.role === 'parent' || currentUser?.role === 'student') {
          const result = await fetchDashboard();
          const data = result?.data || result;
          const profiles = currentUser.role === 'parent' ? data.children || [] : [data];
          if (active) setFamilyRows(profiles.filter((row) => row?.student));
          return;
        }
        const result = await fetchBatches();
        if (!active) return;
        const list = rowsFrom(result, 'batches');
        setBatches(list);
        if (list.length) setBatchId((current) => current || initialBatchId || String(list[0].id));
      } catch (err) {
        if (active) {
          setAccountLoaded(true);
          setMessage(err.message);
        }
      }
    };
    load();
    return () => { active = false; };
  }, [initialBatchId]));

  useFocusEffect(useCallback(() => {
    let active = true;
    if (!apiConfig.isConfigured || !batchId) return undefined;
    const timer = setTimeout(() => {
      setLoading(true);
      setMessage('');
      fetchAttendanceStudents(selectedBatch, date)
        .then((result) => {
          if (!active) return;
          const list = rowsFrom(result, 'students');
          setStudents(list);
          setStatuses(Object.fromEntries(list.map((student) => [
            student.id,
            student.attendance_status || student.attendances?.[0]?.status || 'present',
          ])));
        })
        .catch((err) => { if (active) setMessage(err.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 0);
    return () => { active = false; clearTimeout(timer); };
  }, [batchId, date, selectedBatch]));

  const save = async () => {
    setSaving(true);
    setMessage('');
    try {
      await submitAttendance(selectedBatch, date, students.map((student) => ({ student_id: student.id, status: statuses[student.id] || 'present' })));
      setMessage('');
      notify('Attendance saved successfully.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (user?.role === 'parent' || user?.role === 'student') {
    return (
      <Page>
        <Label color={colors.accent}>TRAINING RECORD</Label>
        <Heading>Attendance</Heading>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>Attendance records entered by your student’s coach.</Text>
        {message ? <Text style={[styles.message, { color: colors.warning }]}>{message}</Text> : null}
        {familyRows.map((row) => {
          const student = row.student;
          const attendance = row.attendance || {};
          const history = student.attendances || [];
          return (
            <Card key={student.id} style={styles.familyAttendance}>
              <Text style={[styles.studentName, { color: colors.text }]}>{student.name}</Text>
              <Text style={[styles.studentId, { color: colors.cyan }]}>{attendance.percentage ?? 0}% attendance · {attendance.present ?? 0} present of {attendance.marked ?? 0} marked</Text>
              {history.length ? history.slice(0, 10).map((record) => (
                <View key={record.id} style={[styles.historyRow, { borderTopColor: colors.border }]}>
                  <Text style={[styles.studentId, { color: colors.textMuted }]}>{formatDate(record.attendance_date || record.date)}</Text>
                  <Text style={[styles.historyStatus, { color: record.status === 'absent' ? colors.danger : record.status === 'late' ? colors.warning : colors.success }]}>{String(record.status || 'unmarked').toUpperCase()}</Text>
                </View>
              )) : <Text style={[styles.emptyText, { color: colors.textMuted }]}>No attendance entries have been recorded yet.</Text>}
            </Card>
          );
        })}
        {!familyRows.length && !message ? (
          <Card style={styles.empty}><Text style={[styles.emptyText, { color: colors.textMuted }]}>No linked student attendance is available for this account.</Text></Card>
        ) : null}
      </Page>
    );
  }

  if (!accountLoaded && apiConfig.isConfigured) {
    return <Page><ActivityIndicator color={colors.accent} style={{ padding: 28 }} /></Page>;
  }

  return (
    <Page>
      <Label color={colors.accent}>SESSION MANAGEMENT</Label>
      <Heading>Attendance</Heading>
      <Text style={[styles.subtitle, { color: colors.textMuted }]}>Record today’s check-in for your assigned batch.</Text>

      <Card style={styles.dateCard}>
        <View>
          <Label>TODAY</Label>
          <Text style={[styles.date, { color: colors.text }]}>{formatDate(new Date())}</Text>
        </View>
        <View style={[styles.dateIcon, { backgroundColor: colors.surfaceRaised }]}><Text style={{ color: colors.cyan, fontSize: 18 }}>✓</Text></View>
      </Card>

      {apiConfig.isConfigured ? (
        <>
          <Label>SELECT BATCH</Label>
          <View style={styles.batchRow}>
            {batches.map((batch) => {
              const active = String(batch.id) === batchId;
              return <Pressable key={batch.id} onPress={() => setBatchId(String(batch.id))} style={[styles.batchChip, { backgroundColor: active ? colors.accent : colors.surface, borderColor: active ? colors.accent : colors.border }]}><Text style={{ color: active ? colors.accentText : colors.text, fontSize: 11, fontWeight: '800' }}>{batch.name}</Text></Pressable>;
            })}
          </View>
          {message ? <Text style={[styles.message, { color: colors.warning }]}>{message}</Text> : null}
          {loading ? <ActivityIndicator color={colors.accent} style={{ padding: 24 }} /> : students.map((student) => (
            <Card key={student.id} style={styles.studentRow}>
              <View style={styles.studentInfo}><Text style={[styles.studentName, { color: colors.text }]}>{student.name}</Text><Text style={[styles.studentId, { color: colors.textMuted }]}>{student.student_id || 'Academy student'}</Text></View>
              <View style={styles.statusActions}>
                {['present', 'absent', 'late'].map((status) => {
                  const active = statuses[student.id] === status;
                  const statusColor = status === 'present' ? colors.success : status === 'absent' ? colors.danger : colors.warning;
                  return <Pressable key={status} onPress={() => setStatuses((current) => ({ ...current, [student.id]: status }))} style={[styles.statusButton, { borderColor: active ? statusColor : colors.border, backgroundColor: active ? `${statusColor}20` : colors.surface }]}><Text style={{ color: active ? statusColor : colors.textMuted, fontSize: 8, fontWeight: '900', textTransform: 'uppercase' }}>{status.slice(0, 1)}</Text></Pressable>;
                })}
              </View>
            </Card>
          ))}
          {!!students.length && <Pressable onPress={save} disabled={saving} style={[styles.saveButton, { backgroundColor: colors.accent, opacity: saving ? 0.65 : 1 }]}><Text style={{ color: colors.accentText, fontWeight: '900', fontSize: 13 }}>{saving ? 'SAVING…' : 'SAVE ATTENDANCE'}</Text></Pressable>}
          {!loading && batches.length === 0 && !message ? <Card style={styles.empty}><Text style={[styles.emptyText, { color: colors.textMuted }]}>No assigned batches were returned by the academy server.</Text></Card> : null}
        </>
      ) : (
        <Card style={styles.empty}>
          <View style={[styles.dateIcon, { backgroundColor: colors.surfaceRaised }]}><Text style={{ color: colors.accent, fontSize: 20 }}>✓</Text></View>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>Ready for your roster</Text>
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>Once the academy API is configured, your assigned batches will appear here. Student records are not mocked or saved on this device.</Text>
          <Text style={[styles.endpoint, { color: colors.cyan }]}>GET /api/v1/coach/attendance/students</Text>
        </Card>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  subtitle: { fontSize: 13, marginTop: -10 },
  dateCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  date: { fontSize: 16, fontWeight: '800', marginTop: 5 },
  dateIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  batchRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -8 },
  batchChip: { borderWidth: 1, borderRadius: 100, paddingHorizontal: 13, paddingVertical: 9 },
  studentRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  studentInfo: { flex: 1, gap: 4 },
  studentName: { fontSize: 13, fontWeight: '800' },
  studentId: { fontSize: 10 },
  familyAttendance: { gap: 10 },
  historyRow: { borderTopWidth: 1, paddingTop: 9, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  historyStatus: { fontSize: 9, fontWeight: '900' },
  statusActions: { flexDirection: 'row', gap: 5 },
  statusButton: { width: 27, height: 27, borderWidth: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  saveButton: { borderRadius: 14, minHeight: 49, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 24 },
  emptyTitle: { fontSize: 15, fontWeight: '800' },
  emptyText: { fontSize: 12, lineHeight: 18, textAlign: 'center', maxWidth: 280 },
  endpoint: { fontSize: 10, fontWeight: '800' },
  message: { fontSize: 12, fontWeight: '700' },
});
