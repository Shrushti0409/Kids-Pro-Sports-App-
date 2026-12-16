import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Card, EmptyState, Label, Page, ScreenHeader, Symbol } from '../../components/UI';
import { useTheme } from '../../theme/ThemeContext';
import { apiConfig, fetchStudents, getSessionUser } from '../../services/api';

function getRows(payload) {
  const rows = payload?.data?.items || payload?.data?.data || payload?.data?.students || payload?.data || payload?.students || [];
  return Array.isArray(rows) ? rows : [];
}

export default function StudentsScreen() {
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const [students, setStudents] = useState([]);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useFocusEffect(useCallback(() => {
    let active = true;
    const timer = setTimeout(async () => {
      if (!apiConfig.isConfigured) return;
      setLoading(true);
      setError('');
      try {
        const currentUser = await getSessionUser();
        const result = await fetchStudents(search.trim());
        if (active) {
          setUser(currentUser);
          setStudents(getRows(result));
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [search]));

  return (
    <Page>
      <ScreenHeader
        eyebrow={user?.role === 'coach' ? 'TEAM MANAGEMENT' : 'FAMILY PORTAL'}
        title={user?.role === 'coach' ? 'Students' : 'Student profiles'}
        subtitle={user?.role === 'coach' ? 'Your assigned roster and player profiles.' : 'Profiles linked to your academy account.'}
      />

      <View style={[styles.searchWrap, { backgroundColor: colors.input, borderColor: colors.border }]}>
        <Symbol color={colors.textMuted}>⌕</Symbol>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search name or student ID"
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { color: colors.text }]}
          returnKeyType="search"
          accessibilityLabel="Search students"
        />
      </View>

      <View style={styles.listHeader}>
        <Label>{apiConfig.isConfigured ? `${students.length} ${user?.role === 'coach' ? 'STUDENTS' : 'LINKED PROFILES'}` : 'ROSTER'}</Label>
        {loading && <ActivityIndicator color={colors.accent} size="small" />}
      </View>

      {!apiConfig.isConfigured ? (
        <EmptyState
          title="Roster will appear here"
          description="Connect the academy API and sign in to load authorized student records."
          action={<Text style={[styles.endpoint, { color: colors.cyan }]}>{user?.role === 'parent' ? 'GET /api/v1/portal/parent/dashboard' : 'GET /api/v1/portal/coach/dashboard'}</Text>}
        />
      ) : error ? (
        <EmptyState
          title="Couldn’t load the roster"
          description={error}
          action={<Pressable onPress={() => setSearch((value) => `${value}`)} style={styles.retryButton}><Text style={[styles.endpoint, { color: colors.cyan }]}>Tap search to try again</Text></Pressable>}
        />
      ) : students.length === 0 && !loading ? (
        <EmptyState
          title={search ? 'No matching students' : 'No students assigned'}
          description={search ? 'Try a different name or ID.' : 'Students assigned to your batches will show here.'}
        />
      ) : students.map((row) => {
        const student = row.student || row;
        const batch = student.batch || student.batches?.[0];
        return (
          <Card key={student.id} onPress={() => router.push(`/student/${student.id}`)} style={styles.studentCard} accessibilityLabel={`Open ${student.name}`}>
            <View style={[styles.avatar, { backgroundColor: colors.surfaceRaised }]}><Text style={[styles.avatarText, { color: colors.accent }]}>{(student.name || 'S').slice(0, 1).toUpperCase()}</Text></View>
            <View style={styles.studentCopy}>
              <Text style={[styles.studentName, { color: colors.text }]}>{student.name || 'Student'}</Text>
              <Text style={[styles.studentMeta, { color: colors.textMuted }]}>{[student.student_id, student.sport?.name || student.sport, batch?.name || batch?.batch?.name].filter(Boolean).join('  ·  ')}</Text>
            </View>
            <Text style={[styles.arrow, { color: colors.textMuted }]}>›</Text>
          </Card>
        );
      })}
    </Page>
  );
}

const styles = StyleSheet.create({
  searchWrap: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, minHeight: 50, borderRadius: 14, borderWidth: 1 },
  input: { flex: 1, fontSize: 13, paddingVertical: 10 },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 3 },
  retryButton: { minHeight: 44, justifyContent: 'center' },
  endpoint: { fontSize: 10, fontWeight: '800', marginTop: 5 },
  studentCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13 },
  avatar: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 16, fontWeight: '900' },
  studentCopy: { flex: 1, gap: 4 },
  studentName: { fontSize: 14, fontWeight: '800' },
  studentMeta: { fontSize: 10 },
  arrow: { fontSize: 24, fontWeight: '500' },
});
