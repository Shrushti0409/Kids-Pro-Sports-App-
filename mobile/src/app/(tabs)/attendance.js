import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { AttendanceRing, Card, Label, Page, ScreenHeader, StatCard } from '../../components/UI';
import DateTimeField from '../../components/DateTimeField';
import { useNotifications } from '../../components/NotificationProvider';
import { useTheme } from '../../theme/ThemeContext';
import {
  apiConfig,
  cancelLeaveRequest,
  correctAttendance,
  fetchAttendanceStudents,
  fetchBatches,
  fetchDashboard,
  fetchLeaveRequests,
  fetchModule,
  getSessionUser,
  ensureTrainingOccurrence,
  respondToLeaveRequest,
  reviewLeaveRequest,
  submitAttendance,
  submitLeaveRequest,
  updateTrainingOccurrence,
} from '../../services/api';
import { formatDate, getLocalDateString } from '../../utils/dateFormat';

function rowsFrom(payload, key) {
  const value = payload?.data?.data || payload?.data?.[key] || payload?.[key] || payload?.data || [];
  return Array.isArray(value) ? value : [];
}

function leaveStatusLabel(status) {
  if (status === 'rejected') return 'DECLINED';
  if (status === 'needs_information') return 'NEEDS INFORMATION';
  return String(status || 'pending').toUpperCase();
}

function leaveHistoryLabel(event) {
  if (event.action === 'attendance.leave_requested') return 'Request submitted';
  if (event.action === 'attendance.leave_response_received') return 'Parent replied';
  if (event.action === 'attendance.leave_cancelled') return 'Request cancelled';
  if (event.status === 'needs_information') return 'Coach requested information';
  if (event.status === 'approved') return 'Request approved';
  if (event.status === 'rejected') return 'Request declined';
  return 'Request updated';
}

export default function AttendanceScreen() {
  const { colors } = useTheme();
  const notify = useNotifications();
  const { batchId: requestedBatchId } = useLocalSearchParams();
  const initialBatchId = Array.isArray(requestedBatchId) ? requestedBatchId[0] : requestedBatchId;
  const [batches, setBatches] = useState([]);
  const [batchId, setBatchId] = useState(initialBatchId || '');
  const selectedBatch = batches.find((batch) => String(batch.id) === batchId);
  const [sessions, setSessions] = useState([]);
  const [sessionKey, setSessionKey] = useState('default');
  const [students, setStudents] = useState([]);
  const [statuses, setStatuses] = useState({});
  const [statusFilter, setStatusFilter] = useState('all');
  const [checkInTimes, setCheckInTimes] = useState({});
  const [checkOutTimes, setCheckOutTimes] = useState({});
  const [attendanceRemarks, setAttendanceRemarks] = useState({});
  const [search, setSearch] = useState('');
  const [user, setUser] = useState(null);
  const [accountLoaded, setAccountLoaded] = useState(false);
  const [familyRows, setFamilyRows] = useState([]);
  const selectedStudentIdRef = useRef('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedLeaveBatchId, setSelectedLeaveBatchId] = useState('');
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [leaveDate, setLeaveDate] = useState(getLocalDateString());
  const [leaveCategory, setLeaveCategory] = useState('Personal');
  const [leaveNote, setLeaveNote] = useState('');
  const [parentResponses, setParentResponses] = useState({});
  const [reviewNotes, setReviewNotes] = useState({});
  const [savingLeave, setSavingLeave] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [correctionAttendance, setCorrectionAttendance] = useState(null);
  const [correctionStatus, setCorrectionStatus] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [savingCorrection, setSavingCorrection] = useState(false);
  const [sessionActionBusy, setSessionActionBusy] = useState(false);
  const [sessionSummary, setSessionSummary] = useState('');
  const [sessionNextFocus, setSessionNextFocus] = useState('');
  const [message, setMessage] = useState('');
  const [sessionError, setSessionError] = useState('');
  const today = getLocalDateString();
  const [date, setDate] = useState(today);
  const selectedSession = sessions.find((session) => String(session.id) === sessionKey);
  const cancelledSession = selectedSession?.occurrence_status === 'cancelled';
  const sessionId = selectedSession?.occurrence_id || null;
  const sessionEligible = Boolean(selectedSession)
    && ['in_progress', 'completed'].includes(selectedSession.occurrence_status);

  useFocusEffect(useCallback(() => {
    let active = true;
    if (!apiConfig.isConfigured) return undefined;
    const load = async () => {
      try {
        const currentUser = await getSessionUser();
        if (!active) return;
        setUser(currentUser);
        setAccountLoaded(true);
        if (currentUser?.role === 'parent') {
          const [result, leaveResult] = await Promise.all([fetchDashboard(), fetchLeaveRequests()]);
          const data = result?.data || result;
          const profiles = data.children || [];
          if (active) {
            const linkedProfiles = profiles.filter((row) => row?.student);
            const selectedProfile = linkedProfiles.find((row) => String(row.student.id) === selectedStudentIdRef.current) || linkedProfiles[0];
            const selectedId = String(selectedProfile?.student.id || '');
            selectedStudentIdRef.current = selectedId;
            setFamilyRows(linkedProfiles);
            setSelectedStudentId(selectedId);
            const childBatches = selectedProfile?.student?.batches || [];
            setSelectedLeaveBatchId((current) => (
              childBatches.some((batch) => String(batch.id) === current)
                ? current
                : String(childBatches[0]?.id || '')
            ));
            setLeaveRequests(rowsFrom(leaveResult, 'leave_requests'));
          }
          return;
        }
        const [result, leaveResult] = await Promise.all([fetchBatches(), fetchLeaveRequests()]);
        if (!active) return;
        const list = rowsFrom(result, 'batches');
        setBatches(list);
        setLeaveRequests(rowsFrom(leaveResult, 'leave_requests'));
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
    if (!apiConfig.isConfigured || !batchId) {
      setSessions([]);
      setSessionKey('default');
      return undefined;
    }

    const loadSessions = async () => {
      setSessionError('');
      setSessions([]);
      setSessionKey('default');
      try {
        const result = await fetchModule('/api/v1/coach/training');
        if (!active) return;
        const list = rowsFrom(result, 'training_schedules')
          .filter((session) => (
            String(session.batch_id) === batchId
            && (session.occurrence_starts_at || session.starts_at)?.slice(0, 10) === date
          ));
        setSessions(list);
        setSessionKey(String(list[0]?.id || 'default'));
      } catch (err) {
        if (active) setSessionError(err.message || 'Could not load today’s scheduled sessions.');
      }
    };

    loadSessions();
    return () => { active = false; };
  }, [batchId, date]));

  useFocusEffect(useCallback(() => {
    let active = true;
    if (!apiConfig.isConfigured || !batchId) return undefined;
    const timer = setTimeout(() => {
      setLoading(true);
      setMessage('');
      fetchAttendanceStudents(selectedBatch, date, sessionKey, selectedSession?.occurrence_id || null)
        .then((result) => {
          if (!active) return;
          const list = rowsFrom(result, 'students');
          setStudents(list);
          setStatuses(Object.fromEntries(list.map((student) => [
            student.id,
            student.attendance_status || student.attendances?.[0]?.status || '',
          ])));
          setCheckInTimes(Object.fromEntries(list.map((student) => [
            student.id,
            student.attendances?.[0]?.check_in_time?.slice(11, 16) || '',
          ])));
          setCheckOutTimes(Object.fromEntries(list.map((student) => [
            student.id,
            student.attendances?.[0]?.check_out_time?.slice(11, 16) || '',
          ])));
          setAttendanceRemarks(Object.fromEntries(list.map((student) => [
            student.id,
            student.attendances?.[0]?.remarks || '',
          ])));
        })
        .catch((err) => { if (active) setMessage(err.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 0);
    return () => { active = false; clearTimeout(timer); };
  }, [batchId, date, selectedBatch, sessionKey, selectedSession?.occurrence_id]));

  const refreshAttendanceRoster = async () => {
    const result = await fetchAttendanceStudents(selectedBatch, date, sessionKey, sessionId);
    const list = rowsFrom(result, 'students');
    setStudents(list);
    setStatuses(Object.fromEntries(list.map((student) => [
      student.id,
      student.attendance_status || student.attendances?.[0]?.status || '',
    ])));
    setCheckInTimes(Object.fromEntries(list.map((student) => [
      student.id,
      student.attendances?.[0]?.check_in_time?.slice(11, 16) || '',
    ])));
    setCheckOutTimes(Object.fromEntries(list.map((student) => [
      student.id,
      student.attendances?.[0]?.check_out_time?.slice(11, 16) || '',
    ])));
    setAttendanceRemarks(Object.fromEntries(list.map((student) => [
      student.id,
      student.attendances?.[0]?.remarks || '',
    ])));
  };

  const updateSessionLocally = (scheduleId, occurrence) => {
    setSessions((current) => current.map((session) => (
      String(session.id) === String(scheduleId)
        ? {
            ...session,
            occurrence_id: occurrence.id,
            occurrence_status: occurrence.status,
            occurrence_starts_at: occurrence.scheduled_start,
            occurrence_ends_at: occurrence.scheduled_end,
            occurrence_venue: occurrence.venue,
            occurrence_reason: occurrence.status_reason,
            occurrence_summary: occurrence.summary,
            occurrence_next_focus: occurrence.next_focus,
          }
        : session
    )));
  };

  const startSession = async () => {
    if (!selectedSession) return;
    setSessionActionBusy(true);
    try {
      let occurrenceId = selectedSession.occurrence_id;
      if (!occurrenceId) {
        const created = await ensureTrainingOccurrence(selectedSession.id);
        const occurrence = created?.data?.data || created?.data || created;
        occurrenceId = occurrence.id;
        updateSessionLocally(selectedSession.id, occurrence);
      }
      const result = await updateTrainingOccurrence(occurrenceId, { status: 'in_progress' });
      updateSessionLocally(selectedSession.id, result?.data?.data || result?.data || result);
      notify('Session started.', 'success');
    } catch (requestError) {
      notify(requestError.message || 'Could not start this session.', 'error');
    } finally {
      setSessionActionBusy(false);
    }
  };

  const completeSession = async () => {
    if (!selectedSession?.occurrence_id || !sessionSummary.trim() || !sessionNextFocus.trim()) {
      notify('Add the session summary and next training focus before completing.', 'error');
      return;
    }
    setSessionActionBusy(true);
    try {
      const result = await updateTrainingOccurrence(selectedSession.occurrence_id, {
        status: 'completed',
        summary: sessionSummary.trim(),
        next_focus: sessionNextFocus.trim(),
      });
      updateSessionLocally(selectedSession.id, result?.data?.data || result?.data || result);
      setSessionSummary('');
      setSessionNextFocus('');
      notify('Session completed and saved.', 'success');
    } catch (requestError) {
      notify(requestError.message || 'Could not complete this session.', 'error');
    } finally {
      setSessionActionBusy(false);
    }
  };

  const save = async () => {
    if (cancelledSession) {
      notify('This session was cancelled. Attendance cannot be recorded.', 'error');
      return;
    }
    if (!sessionEligible) {
      notify('Start the training session before submitting attendance.', 'error');
      return;
    }
    const unmarkedStudents = students.filter((student) => !student.attendances?.[0]);
    const missingStatus = unmarkedStudents.find((student) => !statuses[student.id]);
    if (missingStatus) {
      notify(`Select an attendance status for ${missingStatus.name}.`, 'error');
      return;
    }
    for (const student of unmarkedStudents) {
      const status = statuses[student.id];
      const checkIn = checkInTimes[student.id] || '';
      const checkOut = checkOutTimes[student.id] || '';
      const remark = attendanceRemarks[student.id] || '';
      if (['present', 'late'].includes(status) && !checkIn) {
        notify(`Enter check-in time for ${student.name}.`, 'error');
        return;
      }
      if (status === 'absent' && checkIn) {
        notify(`Absent students cannot have check-in time (${student.name}).`, 'error');
        return;
      }
      if (status === 'excused' && remark.trim().length < 3) {
        notify(`Enter an excused/leave reason for ${student.name}.`, 'error');
        return;
      }
      if (checkOut && !checkIn) {
        notify(`Enter check-in time before check-out for ${student.name}.`, 'error');
        return;
      }
      if (checkIn && checkOut && checkOut < checkIn) {
        notify(`Check-out cannot be earlier than check-in for ${student.name}.`, 'error');
        return;
      }
    }
    const records = unmarkedStudents.map((student) => ({
      student_id: student.id,
      status: statuses[student.id],
      check_in_time: checkInTimes[student.id] || null,
      check_out_time: checkOutTimes[student.id] || null,
      remarks: attendanceRemarks[student.id]?.trim() || null,
    }));
    if (!records.length) {
      notify('Attendance is already submitted for this session.', 'error');
      return;
    }
    setSaving(true);
    setMessage('');
    try {
      await submitAttendance(selectedBatch, date, records, sessionKey, sessionId);
      setMessage('');
      await refreshAttendanceRoster();
      notify('Attendance saved successfully.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmAttendanceSubmission = () => {
    const records = students
      .filter((student) => !student.attendances?.[0])
      .map((student) => ({ student_id: student.id, status: statuses[student.id] }));
    if (!records.length) {
      notify('Choose an actual attendance status for at least one unmarked student.', 'error');
      return;
    }
    const allStatuses = students.map((student) => statuses[student.id]);
    const summary = {
      present: allStatuses.filter((status) => status === 'present').length,
      absent: allStatuses.filter((status) => status === 'absent').length,
      late: allStatuses.filter((status) => status === 'late').length,
      excused: allStatuses.filter((status) => status === 'excused').length,
    };
    const sessionTiming = selectedSession
      ? `${formatDate(selectedSession.occurrence_starts_at || selectedSession.starts_at)} · ${(selectedSession.occurrence_starts_at || selectedSession.starts_at || '').slice(11, 16)}${selectedSession.occurrence_ends_at || selectedSession.ends_at ? ` – ${(selectedSession.occurrence_ends_at || selectedSession.ends_at).slice(11, 16)}` : ''}`
      : 'Unscheduled / legacy session';
    Alert.alert(
      'Confirm attendance?',
      `${selectedBatch?.name || 'Selected batch'} · ${date}\n\nTotal students: ${students.length}\nPresent: ${summary.present}\nAbsent: ${summary.absent}\nLate: ${summary.late}\nExcused: ${summary.excused}\nSession timing: ${sessionTiming}`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Confirm Attendance', onPress: save },
      ],
    );
  };

  const saveCorrection = async () => {
    const reason = correctionReason.trim();
    if (!correctionAttendance || reason.length < 5) {
      notify('Provide a reason of at least five characters for the correction.', 'error');
      return;
    }
    setSavingCorrection(true);
    try {
      await correctAttendance(correctionAttendance.id, correctionStatus, reason);
      setCorrectionAttendance(null);
      setCorrectionReason('');
      await refreshAttendanceRoster();
      notify('Attendance correction saved with its audit history.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSavingCorrection(false);
    }
  };

  const selectedFamilyRow = familyRows.find((row) => String(row.student.id) === selectedStudentId) || familyRows[0];
  const selectedStudent = selectedFamilyRow?.student;
  const selectedChildLeaves = selectedStudent
    ? leaveRequests.filter((request) => String(request.student_id) === String(selectedStudent.id))
    : [];
  const visibleCoachLeaves = leaveRequests.filter((request) => (
    !batchId || String(request.batch_id) === batchId
  ));
  const visibleStudents = students.filter((student) => {
    const matchesSearch = String(student.name || '').toLowerCase().includes(search.trim().toLowerCase());
    const currentStatus = student.attendances?.[0]?.status || statuses[student.id] || '';
    const matchesStatus = statusFilter === 'all' || currentStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });
  const attendanceSummary = {
    total: students.length,
    present: students.filter((student) => (student.attendances?.[0]?.status || statuses[student.id]) === 'present').length,
    absent: students.filter((student) => (student.attendances?.[0]?.status || statuses[student.id]) === 'absent').length,
    late: students.filter((student) => (student.attendances?.[0]?.status || statuses[student.id]) === 'late').length,
    excused: students.filter((student) => (student.attendances?.[0]?.status || statuses[student.id]) === 'excused').length,
  };
  const recordedStatuses = students.map((student) => student.attendance_status || student.attendances?.[0]?.status || '').filter(Boolean);
  const recordedPresent = recordedStatuses.filter((status) => status === 'present' || status === 'late').length;
  const recordedAttendance = recordedStatuses.length
    ? (recordedPresent / recordedStatuses.length) * 100
    : null;

  const markAllPresent = () => {
    setStatuses((current) => ({
      ...current,
      ...Object.fromEntries(
        students.filter((student) => !student.attendances?.[0]).map((student) => [student.id, 'present']),
      ),
    }));
    notify('All unmarked students were set to present.', 'success');
  };

  const refreshLeaveRequests = async () => {
    const result = await fetchLeaveRequests();
    setLeaveRequests(rowsFrom(result, 'leave_requests'));
  };

  const submitParentLeave = async () => {
    if (!selectedStudent || !selectedLeaveBatchId) {
      notify('Choose a linked child and their current batch first.', 'error');
      return;
    }
    if (!leaveDate || leaveDate < today) {
      notify('Choose today or a future leave date.', 'error');
      return;
    }
    setSavingLeave(true);
    try {
      const reason = leaveNote.trim()
        ? `${leaveCategory}: ${leaveNote.trim()}`
        : leaveCategory;
      await submitLeaveRequest(selectedStudent.id, selectedLeaveBatchId, leaveDate, reason);
      setLeaveNote('');
      setLeaveDate(today);
      await refreshLeaveRequests();
      notify('Leave request submitted for review.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSavingLeave(false);
    }
  };

  const sendParentResponse = async (request) => {
    const response = String(parentResponses[request.id] || '').trim();
    if (response.length < 3 || savingLeave) return;
    setSavingLeave(true);
    try {
      await respondToLeaveRequest(request.id, response);
      setParentResponses((current) => ({ ...current, [request.id]: '' }));
      await refreshLeaveRequests();
      notify('Additional information sent to the academy.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSavingLeave(false);
    }
  };

  const withdrawParentLeave = (request) => {
    Alert.alert('Cancel leave request?', 'Only pending requests can be cancelled.', [
      { text: 'Keep request', style: 'cancel' },
      {
        text: 'Cancel request',
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelLeaveRequest(request.id);
            await refreshLeaveRequests();
            notify('Pending leave request cancelled.', 'success');
          } catch (err) {
            notify(err.message, 'error');
          }
        },
      },
    ]);
  };

  const confirmCoachReview = (request, status) => {
    const note = String(reviewNotes[request.id] || '').trim();
    if (['needs_information', 'rejected'].includes(status) && note.length < 5) {
      notify(
        status === 'needs_information'
          ? 'Add a short note explaining what information is needed.'
          : 'Add a short reason before declining the request.',
        'error',
      );
      return;
    }
    const labels = {
      approved: 'Approve leave request?',
      rejected: 'Decline leave request?',
      needs_information: 'Request more information?',
    };
    Alert.alert(labels[status], `${request.student_name || 'Student'} · ${formatDate(request.leave_date)}`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: status === 'approved' ? 'Approve' : status === 'rejected' ? 'Decline' : 'Request information',
        style: status === 'rejected' ? 'destructive' : 'default',
        onPress: async () => {
          try {
            await reviewLeaveRequest(request.id, status, note);
            setReviewNotes((current) => ({ ...current, [request.id]: '' }));
            await refreshLeaveRequests();
            notify(
              status === 'needs_information'
                ? 'More information requested from the parent.'
                : `Leave request ${status === 'approved' ? 'approved' : 'declined'}.`,
              'success',
            );
          } catch (err) {
            notify(err.message, 'error');
          }
        },
      },
    ]);
  };

  if (user?.role === 'parent') {
    const childBatches = selectedStudent?.batches || [];
    const childAttendance = selectedFamilyRow?.attendance || {};
    const childHistory = selectedStudent?.attendances || [];
    return (
      <Page>
        <ScreenHeader
          eyebrow="TRAINING RECORD"
          title="Attendance"
          subtitle={`Selected child: ${selectedStudent?.name || 'Loading linked profile'}`}
        />
        {message ? <Text style={[styles.message, { color: colors.warningText }]}>{message}</Text> : null}
        {familyRows.length > 1 && (
          <View>
            <Label>CHOOSE CHILD</Label>
            <View style={styles.batchRow}>
              {familyRows.map((row) => (
                <Pressable
                  accessibilityRole="button"
                  key={row.student.id}
                  onPress={() => {
                    selectedStudentIdRef.current = String(row.student.id);
                      setSelectedStudentId(String(row.student.id));
                      setSelectedLeaveBatchId(String(row.student.batches?.[0]?.id || ''));
                  }}
                  style={[styles.batchChip, { backgroundColor: String(row.student.id) === selectedStudentId ? colors.accent : colors.surface, borderColor: String(row.student.id) === selectedStudentId ? colors.accent : colors.border }]}
                >
                  <Text style={{ color: String(row.student.id) === selectedStudentId ? colors.accentText : colors.text, fontSize: 11, fontWeight: '800' }}>{row.student.name}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
        {selectedStudent ? (
          <>
            <Card style={styles.familyAttendance}>
              <Text style={[styles.studentName, { color: colors.text }]}>{selectedStudent.name}</Text>
              <Text style={[styles.studentId, { color: colors.cyan }]}>
                {childAttendance.percentage == null
                  ? 'Attendance not available'
                  : `${childAttendance.percentage}% attendance · ${childAttendance.present ?? '—'} present of ${childAttendance.marked ?? '—'} marked`}
              </Text>
              {childHistory.length ? childHistory.slice(0, 10).map((record) => (
                <View key={record.id} style={[styles.historyRow, { borderTopColor: colors.border }]}>
                  <Text style={[styles.studentId, { color: colors.textMuted }]}>{formatDate(record.attendance_date || record.date)}</Text>
                  <View style={styles.historyCopy}>
                    <Text style={[styles.historyStatus, { color: record.status === 'absent' ? colors.dangerText : record.status === 'late' ? colors.warningText : colors.successText }]}>{String(record.status || 'unmarked').toUpperCase()}</Text>
                    {record.check_in_time || record.check_out_time ? (
                      <Text style={[styles.studentId, { color: colors.textMuted }]}>
                        {record.check_in_time ? `In ${String(record.check_in_time).slice(11, 16)}` : ''}
                        {record.check_in_time && record.check_out_time ? ' · ' : ''}
                        {record.check_out_time ? `Out ${String(record.check_out_time).slice(11, 16)}` : ''}
                      </Text>
                    ) : null}
                  </View>
                </View>
              )) : <Text style={[styles.emptyText, { color: colors.textMuted }]}>No attendance entries have been recorded yet.</Text>}
            </Card>

            <Card style={styles.leaveForm}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Request leave</Text>
              <Text style={[styles.helperText, { color: colors.textMuted }]}>Choose the child&apos;s batch and date. Do not include unnecessary medical details.</Text>
              <Label>CHILD&apos;S BATCH</Label>
              {childBatches.length ? (
                <View style={styles.batchRow}>
                  {childBatches.map((batch) => {
                    const active = String(batch.id) === selectedLeaveBatchId;
                    return (
                      <Pressable key={batch.id} onPress={() => setSelectedLeaveBatchId(String(batch.id))} style={[styles.batchChip, { backgroundColor: active ? colors.accent : colors.surface, borderColor: active ? colors.accent : colors.border }]}>
                        <Text style={{ color: active ? colors.accentText : colors.text, fontSize: 11, fontWeight: '800' }}>{batch.name}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : <Text style={[styles.emptyText, { color: colors.textMuted }]}>No current batch is linked to this child.</Text>}
              <DateTimeField label="Leave date" value={leaveDate} onChange={setLeaveDate} minimumDate={new Date()} />
              <Label>REASON CATEGORY</Label>
              <View style={styles.batchRow}>
                {['Personal', 'Travel', 'Schedule conflict', 'Other'].map((category) => {
                  const active = leaveCategory === category;
                  return (
                    <Pressable key={category} onPress={() => setLeaveCategory(category)} style={[styles.batchChip, { backgroundColor: active ? colors.accent : colors.surface, borderColor: active ? colors.accent : colors.border }]}>
                      <Text style={{ color: active ? colors.accentText : colors.text, fontSize: 10, fontWeight: '800' }}>{category}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <TextInput
                accessibilityLabel="Optional leave note"
                maxLength={1900}
                multiline
                onChangeText={setLeaveNote}
                placeholder="Optional note"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, styles.multilineInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
                textAlignVertical="top"
                value={leaveNote}
              />
              <Pressable
                accessibilityRole="button"
                disabled={savingLeave || !childBatches.length}
                onPress={submitParentLeave}
                style={[styles.saveButton, { backgroundColor: colors.accent, opacity: savingLeave || !childBatches.length ? 0.6 : 1 }]}
              >
                <Text style={{ color: colors.accentText, fontWeight: '900', fontSize: 13 }}>{savingLeave ? 'SENDING…' : 'SUBMIT REQUEST'}</Text>
              </Pressable>
            </Card>

            <Card style={styles.leaveForm}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Leave request history</Text>
              {selectedChildLeaves.length ? selectedChildLeaves.map((request) => (
                <View key={request.id} style={[styles.leaveItem, { borderTopColor: colors.border }]}>
                  <View style={styles.leaveHeader}>
                    <View style={styles.studentInfo}>
                      <Text style={[styles.studentName, { color: colors.text }]}>{formatDate(request.leave_date)} · {request.batch_name || 'Batch'}</Text>
                      <Text style={[styles.helperText, { color: colors.textMuted }]}>{request.reason}</Text>
                    </View>
                    <Text style={[styles.historyStatus, { color: request.status === 'approved' ? colors.successText : request.status === 'rejected' ? colors.dangerText : colors.warningText }]}>{leaveStatusLabel(request.status)}</Text>
                  </View>
                  {request.review_remarks ? <Text style={[styles.helperText, { color: colors.textMuted }]}>Coach: {request.review_remarks}</Text> : null}
                  {request.parent_response ? <Text style={[styles.helperText, { color: colors.textMuted }]}>Your reply: {request.parent_response}</Text> : null}
                  {request.status === 'needs_information' ? (
                    <>
                      <TextInput
                        accessibilityLabel={`Additional information for leave request on ${request.leave_date}`}
                        maxLength={2000}
                        multiline
                        onChangeText={(value) => setParentResponses((current) => ({ ...current, [request.id]: value }))}
                        placeholder="Reply to the coach"
                        placeholderTextColor={colors.textMuted}
                        style={[styles.input, styles.multilineInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
                        textAlignVertical="top"
                        value={parentResponses[request.id] || ''}
                      />
                      <Pressable
                        accessibilityRole="button"
                        disabled={savingLeave || String(parentResponses[request.id] || '').trim().length < 3}
                        onPress={() => sendParentResponse(request)}
                        style={[styles.smallAction, { backgroundColor: colors.accent, opacity: savingLeave || String(parentResponses[request.id] || '').trim().length < 3 ? 0.6 : 1 }]}
                      >
                        <Text style={{ color: colors.accentText, fontSize: 10, fontWeight: '900' }}>{savingLeave ? 'SENDING…' : 'SEND RESPONSE'}</Text>
                      </Pressable>
                    </>
                  ) : null}
                  {request.status === 'pending' ? (
                    <Pressable accessibilityRole="button" onPress={() => withdrawParentLeave(request)} style={[styles.smallAction, { backgroundColor: colors.surfaceRaised }]}>
                      <Text style={{ color: colors.text, fontSize: 10, fontWeight: '900' }}>CANCEL REQUEST</Text>
                    </Pressable>
                  ) : null}
                  {request.history?.length ? (
                    <View style={[styles.leaveTimeline, { borderLeftColor: colors.border }]}>
                      {request.history.map((event, index) => (
                        <View key={`${event.action}-${event.created_at}-${index}`}>
                          <Text style={[styles.historyLabel, { color: colors.text }]}>{leaveHistoryLabel(event)}</Text>
                          <Text style={[styles.helperText, { color: colors.textMuted }]}>{event.actor_name || 'Academy team'} · {formatDate(event.created_at)}</Text>
                          {event.note ? <Text style={[styles.helperText, { color: colors.textMuted }]}>{event.note}</Text> : null}
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              )) : <Text style={[styles.emptyText, { color: colors.textMuted }]}>No leave requests for this child.</Text>}
            </Card>
          </>
        ) : null}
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
      <View style={[styles.attendanceTopBar, { backgroundColor: colors.hero }]}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.push('/more'))} accessibilityRole="button" accessibilityLabel="Back to previous screen" style={styles.attendanceBack}>
          <Text style={{ color: colors.heroText, fontSize: 22, fontWeight: '700' }}>‹</Text>
        </Pressable>
        <View style={styles.attendanceHeaderCopy}>
          <Label color={colors.highlight}>COACH WORKSPACE</Label>
          <Text style={[styles.attendanceHeaderTitle, { color: colors.heroText }]}>Attendance</Text>
          <Text style={[styles.attendanceHeaderSubtitle, { color: colors.heroMuted }]}>Assigned batches · session roster</Text>
        </View>
        <Pressable onPress={() => setDate(today)} accessibilityRole="button" accessibilityLabel="Set attendance date to today" style={[styles.todayButton, { backgroundColor: colors.highlight }]}>
          <Text style={{ color: colors.highlightText, fontSize: 9, fontWeight: '900' }}>TODAY</Text>
        </Pressable>
      </View>
      <ScreenHeader
        eyebrow="SESSION MANAGEMENT"
        title={selectedBatch?.name || 'Select a batch'}
        subtitle={[selectedBatch?.sport?.name || selectedBatch?.sport_name, selectedBatch?.branch?.name || selectedBatch?.branch_name].filter(Boolean).join(' · ') || 'Record attendance for your assigned batch.'}
      />

      <Card style={styles.dateCard}>
        <View style={{ flex: 1 }}>
          <DateTimeField label="Attendance date" value={date} onChange={setDate} maximumDate={new Date()} />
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
          <View>
            <Label>SELECT SESSION</Label>
            <View style={styles.batchRow}>
              {sessions.map((session) => {
                const active = String(session.id) === sessionKey;
                const start = session.occurrence_starts_at || session.starts_at;
                return start ? (
                  <Pressable key={session.id} onPress={() => setSessionKey(String(session.id))} style={[styles.batchChip, { backgroundColor: active ? colors.accent : colors.surface, borderColor: active ? colors.accent : colors.border }]}>
                    <Text style={{ color: active ? colors.accentText : colors.text, fontSize: 10, fontWeight: '800' }}>{formatDate(start)} · {start.slice(11, 16)}{session.occurrence_venue || session.venue ? ` · ${session.occurrence_venue || session.venue}` : ''}</Text>
                  </Pressable>
                ) : null;
              })}
            </View>
          </View>
          {selectedSession ? (
            <Card style={styles.leaveForm}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {String(selectedSession.occurrence_status || 'scheduled').replace('_', ' ').toUpperCase()}
              </Text>
              <Text style={[styles.helperText, { color: colors.textMuted }]}>
                {formatDate(selectedSession.occurrence_starts_at || selectedSession.starts_at)}
                {' · '}
                {(selectedSession.occurrence_starts_at || selectedSession.starts_at || '').slice(11, 16)}
                {' · '}
                {selectedSession.occurrence_venue || selectedSession.venue || 'Venue not set'}
              </Text>
              {selectedSession.occurrence_reason ? <Text style={[styles.helperText, { color: colors.warningText }]}>{selectedSession.occurrence_reason}</Text> : null}
              {selectedSession.occurrence_summary ? <Text style={[styles.helperText, { color: colors.text }]}>Summary: {selectedSession.occurrence_summary}</Text> : null}
              {selectedSession.occurrence_next_focus ? <Text style={[styles.helperText, { color: colors.text }]}>Next focus: {selectedSession.occurrence_next_focus}</Text> : null}
              {['scheduled', 'rescheduled', null, undefined].includes(selectedSession.occurrence_status) ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={sessionActionBusy || cancelledSession}
                  onPress={startSession}
                  style={[styles.smallAction, { backgroundColor: colors.accent, opacity: sessionActionBusy ? 0.6 : 1 }]}
                >
                  <Text style={{ color: colors.accentText, fontSize: 10, fontWeight: '900' }}>{sessionActionBusy ? 'STARTING…' : 'START SESSION'}</Text>
                </Pressable>
              ) : null}
              {selectedSession.occurrence_status === 'in_progress' ? (
                <>
                  <TextInput
                    accessibilityLabel="Session summary"
                    maxLength={5000}
                    multiline
                    onChangeText={setSessionSummary}
                    placeholder="Session summary"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, styles.multilineInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
                    textAlignVertical="top"
                    value={sessionSummary}
                  />
                  <TextInput
                    accessibilityLabel="Next training focus"
                    maxLength={5000}
                    multiline
                    onChangeText={setSessionNextFocus}
                    placeholder="Next training focus"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, styles.multilineInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
                    textAlignVertical="top"
                    value={sessionNextFocus}
                  />
                  <Pressable
                    accessibilityRole="button"
                    disabled={sessionActionBusy || !sessionSummary.trim() || !sessionNextFocus.trim()}
                    onPress={completeSession}
                      style={[styles.smallAction, { backgroundColor: colors.successStrong, opacity: sessionActionBusy || !sessionSummary.trim() || !sessionNextFocus.trim() ? 0.6 : 1 }]}
                  >
                    <Text style={{ color: colors.accentText, fontSize: 10, fontWeight: '800' }}>{sessionActionBusy ? 'SAVING…' : 'COMPLETE SESSION'}</Text>
                  </Pressable>
                </>
              ) : null}
            </Card>
          ) : null}
          {sessionError ? <Text style={[styles.message, { color: colors.warningText }]}>{sessionError}</Text> : null}
          {cancelledSession ? <Text style={[styles.message, { color: colors.dangerText }]}>Attendance is disabled because this session was cancelled.</Text> : null}
          {message ? <Text style={[styles.message, { color: colors.warningText }]}>{message}</Text> : null}
          {students.length ? (
            <>
              <Card style={styles.attendanceOverview}>
                <AttendanceRing value={recordedAttendance} size={100} />
                <View style={styles.attendanceOverviewCopy}>
                  <Label>RECORDED SESSION RATE</Label>
                  <Text style={[styles.attendanceOverviewTitle, { color: colors.text }]}>{recordedStatuses.length ? `${recordedPresent} present of ${recordedStatuses.length} marked` : 'Not available'}</Text>
                  <Text style={[styles.helperText, { color: colors.textMuted }]}>Based only on saved attendance returned for this roster.</Text>
                </View>
              </Card>
              <View style={styles.summaryGrid}>
                <StatCard label="TOTAL" value={attendanceSummary.total} note="Assigned" accent={colors.cyan} />
                <StatCard label="PRESENT" value={attendanceSummary.present} note="On time" accent={colors.success} />
                <StatCard label="ABSENT" value={attendanceSummary.absent} note="Missing" accent={colors.danger} />
                <StatCard label="LATE" value={attendanceSummary.late} note="Delayed" accent={colors.warning} />
                <StatCard label="EXCUSED" value={attendanceSummary.excused} note="Approved" accent={colors.cyan} />
              </View>
            </>
          ) : null}
          {!loading && students.length ? (
            <View style={styles.rosterTools}>
              <TextInput
                accessibilityLabel="Search students"
                onChangeText={setSearch}
                placeholder="Search student"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
                value={search}
              />
              <Pressable
                accessibilityRole="button"
                disabled={!sessionEligible}
                onPress={markAllPresent}
                style={[styles.smallAction, { backgroundColor: colors.surfaceRaised, opacity: sessionEligible ? 1 : 0.6 }]}
              >
                <Text style={{ color: colors.cyan, fontSize: 10, fontWeight: '900' }}>MARK ALL PRESENT</Text>
              </Pressable>
              <View style={styles.statusFilters}>
                {['all', 'present', 'absent', 'late', 'excused'].map((status) => {
                  const active = statusFilter === status;
                  return (
                    <Pressable
                      key={status}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => setStatusFilter(status)}
                      style={[styles.filterChip, { backgroundColor: active ? colors.accent : colors.surface, borderColor: active ? colors.accent : colors.border }]}
                    >
                      <Text style={{ color: active ? colors.accentText : colors.textMuted, fontSize: 9, fontWeight: '900', textTransform: 'uppercase' }}>{status}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
          {loading ? <ActivityIndicator color={colors.accent} style={{ padding: 24 }} /> : visibleStudents.map((student) => {
            const existing = student.attendances?.[0];
            const isCorrecting = existing && correctionAttendance?.id === existing.id;
            return (
              <Card key={student.id} style={styles.studentCard}>
                <View style={styles.studentTopRow}>
                  <View style={styles.studentInfo}>
                    <Pressable accessibilityRole="button" onPress={() => router.push(`/student/${student.id}`)} style={styles.profileLink}>
                      <Text style={[styles.studentName, { color: colors.cyan }]}>{student.name}</Text>
                    </Pressable>
                    <Text style={[styles.studentId, { color: colors.textMuted }]}>{student.student_id || 'Academy student'}</Text>
                  </View>
                  {existing ? (
                    <View style={styles.existingStatus}>
                      <Text style={[styles.historyStatus, { color: colors.cyan }]}>{String(existing.status).toUpperCase()}</Text>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          setCorrectionAttendance(existing);
                          setCorrectionStatus(existing.status);
                          setCorrectionReason('');
                        }}
                        style={styles.correctButton}
                      >
                        <Text style={[styles.correctAction, { color: colors.cyan }]}>CORRECT</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <View style={styles.statusActions}>
                      {[
                        ['present', 'Present'],
                        ['absent', 'Absent'],
                        ['late', 'Late'],
                        ['excused', 'Excused'],
                      ].map(([status, label]) => {
                        const active = statuses[student.id] === status;
                        const statusColor = status === 'present' ? colors.success : status === 'absent' ? colors.danger : status === 'late' ? colors.warning : colors.cyan;
                        const statusTextColor = status === 'present' ? colors.successText : status === 'absent' ? colors.dangerText : status === 'late' ? colors.warningText : colors.cyan;
                        return (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`${student.name} ${status}`}
                            key={status}
                            onPress={() => setStatuses((current) => ({ ...current, [student.id]: status }))}
                            style={[styles.statusButton, { borderColor: active ? statusColor : colors.border, backgroundColor: active ? `${statusColor}20` : colors.surface }]}
                          >
                            <Text style={{ color: active ? statusTextColor : colors.textMuted, fontSize: 10, fontWeight: '800' }}>{label}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  )}
                </View>
                {!existing && ['present', 'late'].includes(statuses[student.id]) ? (
                  <View style={styles.timeRow}>
                    <DateTimeField
                      label="Check-in"
                      mode="time"
                      value={checkInTimes[student.id] || ''}
                      onChange={(time) => setCheckInTimes((current) => ({ ...current, [student.id]: time }))}
                    />
                    <DateTimeField
                      label="Check-out"
                      mode="time"
                      value={checkOutTimes[student.id] || ''}
                      onChange={(time) => setCheckOutTimes((current) => ({ ...current, [student.id]: time }))}
                    />
                  </View>
                ) : null}
                {!existing ? (
                  <TextInput
                    accessibilityLabel={`${student.name} attendance remarks`}
                    maxLength={2000}
                    multiline
                    onChangeText={(value) => setAttendanceRemarks((current) => ({ ...current, [student.id]: value }))}
                    placeholder={statuses[student.id] === 'excused' ? 'Required reason for excused attendance' : 'Attendance remarks (optional)'}
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, styles.multilineInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
                    textAlignVertical="top"
                    value={attendanceRemarks[student.id] || ''}
                  />
                ) : null}
                {student.approved_leave ? <Text style={[styles.helperText, { color: colors.warningText }]}>Approved leave request · confirm actual attendance separately.</Text> : null}
                {isCorrecting ? (
                  <View style={[styles.correctionPanel, { borderTopColor: colors.border }]}>
                    <Label>ATTENDANCE CORRECTION</Label>
                    <View style={styles.batchRow}>
                      {['present', 'absent', 'late', 'excused'].map((status) => {
                        const active = correctionStatus === status;
                        return (
                          <Pressable key={status} onPress={() => setCorrectionStatus(status)} style={[styles.batchChip, { backgroundColor: active ? colors.accent : colors.surface, borderColor: active ? colors.accent : colors.border }]}>
                            <Text style={{ color: active ? colors.accentText : colors.text, fontSize: 10, fontWeight: '800' }}>{status.toUpperCase()}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    <TextInput
                      accessibilityLabel="Reason for attendance correction"
                      maxLength={2000}
                      multiline
                      onChangeText={setCorrectionReason}
                      placeholder="Required reason for this correction"
                      placeholderTextColor={colors.textMuted}
                      style={[styles.input, styles.multilineInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
                      textAlignVertical="top"
                      value={correctionReason}
                    />
                    <View style={styles.reviewActions}>
                      <Pressable accessibilityRole="button" disabled={savingCorrection || correctionReason.trim().length < 5} onPress={saveCorrection} style={[styles.smallAction, { backgroundColor: colors.accent, opacity: savingCorrection || correctionReason.trim().length < 5 ? 0.6 : 1 }]}>
                        <Text style={{ color: colors.accentText, fontSize: 10, fontWeight: '900' }}>{savingCorrection ? 'SAVING…' : 'SAVE CORRECTION'}</Text>
                      </Pressable>
                      <Pressable accessibilityRole="button" disabled={savingCorrection} onPress={() => setCorrectionAttendance(null)} style={[styles.smallAction, { backgroundColor: colors.surfaceRaised }]}>
                        <Text style={{ color: colors.text, fontSize: 10, fontWeight: '900' }}>CANCEL</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </Card>
            );
          })}
          {!!students.length && <Pressable onPress={confirmAttendanceSubmission} disabled={cancelledSession || saving || !students.some((student) => !student.attendances?.[0] && statuses[student.id])} style={[styles.saveButton, { backgroundColor: colors.accent, opacity: cancelledSession || saving || !students.some((student) => !student.attendances?.[0] && statuses[student.id]) ? 0.65 : 1 }]}><Text style={{ color: colors.accentText, fontWeight: '900', fontSize: 13 }}>{saving ? 'SAVING…' : 'REVIEW & CONFIRM ATTENDANCE'}</Text></Pressable>}
          <Card style={styles.leaveForm}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Leave requests</Text>
            <Text style={[styles.helperText, { color: colors.textMuted }]}>Review parent requests for the selected assigned batch.</Text>
            {visibleCoachLeaves.length ? visibleCoachLeaves.map((request) => (
              <View key={request.id} style={[styles.leaveItem, { borderTopColor: colors.border }]}>
                <View style={styles.leaveHeader}>
                  <View style={styles.studentInfo}>
                    <Text style={[styles.studentName, { color: colors.text }]}>{request.student_name || 'Student'}</Text>
                    <Text style={[styles.helperText, { color: colors.textMuted }]}>{formatDate(request.leave_date)} · {request.batch_name || 'Batch'}</Text>
                  </View>
                  <Text style={[styles.historyStatus, { color: request.status === 'approved' ? colors.successText : request.status === 'rejected' ? colors.dangerText : colors.warningText }]}>{leaveStatusLabel(request.status)}</Text>
                </View>
                <Text style={[styles.helperText, { color: colors.textMuted }]}>{request.reason}</Text>
                {request.parent_response ? <Text style={[styles.helperText, { color: colors.text }]}>Parent response: {request.parent_response}</Text> : null}
                {request.status === 'pending' ? (
                  <>
                    <TextInput
                      accessibilityLabel={`Decision note for ${request.student_name || 'student'} leave request`}
                      maxLength={2000}
                      multiline
                      onChangeText={(value) => setReviewNotes((current) => ({ ...current, [request.id]: value }))}
                      placeholder="Decision note (required to request information or decline)"
                      placeholderTextColor={colors.textMuted}
                      style={[styles.input, styles.multilineInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
                      textAlignVertical="top"
                      value={reviewNotes[request.id] || ''}
                    />
                    <View style={styles.reviewActions}>
                      {[
                        ['approved', 'APPROVE'],
                        ['needs_information', 'ASK FOR INFO'],
                        ['rejected', 'DECLINE'],
                      ].map(([status, label]) => (
                        <Pressable
                          accessibilityRole="button"
                          key={status}
                          onPress={() => confirmCoachReview(request, status)}
                          style={[styles.smallAction, { backgroundColor: status === 'rejected' ? colors.dangerStrong : status === 'approved' ? colors.accent : colors.surfaceRaised }]}
                        >
                          <Text style={{ color: status === 'rejected' || status === 'approved' ? colors.accentText : colors.text, fontSize: 9, fontWeight: '900' }}>{label}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </>
                ) : null}
                {request.review_remarks ? <Text style={[styles.helperText, { color: colors.textMuted }]}>Coach note: {request.review_remarks}</Text> : null}
                {request.history?.length ? (
                  <View style={[styles.leaveTimeline, { borderLeftColor: colors.border }]}>
                    {request.history.slice(-4).map((event, index) => (
                      <View key={`${event.action}-${event.created_at}-${index}`}>
                        <Text style={[styles.historyLabel, { color: colors.text }]}>{leaveHistoryLabel(event)}</Text>
                        <Text style={[styles.helperText, { color: colors.textMuted }]}>{event.actor_name || 'Academy team'} · {formatDate(event.created_at)}</Text>
                        {event.note ? <Text style={[styles.helperText, { color: colors.textMuted }]}>{event.note}</Text> : null}
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            )) : <Text style={[styles.emptyText, { color: colors.textMuted }]}>No leave requests for this batch.</Text>}
          </Card>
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
  batchChip: { borderWidth: 1, borderRadius: 100, minHeight: 44, paddingHorizontal: 13, paddingVertical: 9, justifyContent: 'center' },
  sectionTitle: { fontSize: 15, fontWeight: '900' },
  helperText: { fontSize: 11, lineHeight: 16 },
  leaveForm: { gap: 12 },
  input: { borderWidth: 1, borderRadius: 12, minHeight: 44, paddingHorizontal: 12, paddingVertical: 10, fontSize: 12 },
  multilineInput: { minHeight: 72 },
  leaveItem: { borderTopWidth: 1, paddingTop: 12, gap: 8 },
  leaveHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  leaveTimeline: { gap: 8, borderLeftWidth: 1, paddingLeft: 10 },
  historyLabel: { fontSize: 11, fontWeight: '800' },
  reviewActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  smallAction: { borderRadius: 10, minHeight: 44, paddingHorizontal: 12, paddingVertical: 10, alignSelf: 'flex-start', justifyContent: 'center' },
  studentCard: { gap: 10, padding: 13 },
  studentTopRow: { flexDirection: 'row', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 },
  studentInfo: { flex: 1, gap: 4 },
  studentName: { fontSize: 13, fontWeight: '800' },
  profileLink: { minHeight: 44, justifyContent: 'center' },
  studentId: { fontSize: 10 },
  existingStatus: { alignItems: 'flex-end', gap: 6 },
  correctAction: { fontSize: 9, fontWeight: '900' },
  correctButton: { minWidth: 44, minHeight: 44, alignItems: 'flex-end', justifyContent: 'center' },
  correctionPanel: { borderTopWidth: 1, paddingTop: 10, gap: 9 },
  familyAttendance: { gap: 10 },
  attendanceTopBar: { minHeight: 94, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 8 },
  attendanceBack: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  attendanceHeaderCopy: { flex: 1, gap: 2 },
  attendanceHeaderTitle: { fontSize: 20, fontWeight: '900' },
  attendanceHeaderSubtitle: { fontSize: 10 },
  todayButton: { minWidth: 54, minHeight: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 9 },
  attendanceOverview: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
  attendanceOverviewCopy: { flex: 1, gap: 5 },
  attendanceOverviewTitle: { fontSize: 14, fontWeight: '900' },
  historyRow: { borderTopWidth: 1, paddingTop: 9, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  historyCopy: { alignItems: 'flex-end', gap: 3 },
  historyStatus: { fontSize: 9, fontWeight: '900' },
  statusActions: { flexDirection: 'row', flexWrap: 'wrap', flexBasis: '100%', justifyContent: 'space-between', gap: 5, marginTop: 4 },
  statusButton: { minWidth: 72, minHeight: 44, borderWidth: 1, borderRadius: 12, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  rosterTools: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statusFilters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, width: '100%' },
  filterChip: { minWidth: 44, minHeight: 44, borderWidth: 1, borderRadius: 100, paddingHorizontal: 10, justifyContent: 'center', alignItems: 'center' },
  timeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  saveButton: { borderRadius: 14, minHeight: 49, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 24 },
  emptyTitle: { fontSize: 15, fontWeight: '800' },
  emptyText: { fontSize: 12, lineHeight: 18, textAlign: 'center', maxWidth: 280 },
  endpoint: { fontSize: 10, fontWeight: '800' },
  message: { fontSize: 12, fontWeight: '700' },
});
