import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Card, Heading, Label, Page, Symbol } from '../../components/UI';
import { useNotifications } from '../../components/NotificationProvider';
import { useTheme } from '../../theme/ThemeContext';
import { apiConfig, clearSessionToken, getSessionToken, getSessionUser, signOut } from '../../services/api';

const coachModules = [
  { slug: 'performance', title: 'Performance', description: 'Assessments and progress', icon: '↗', color: 'cyan' },
  { slug: 'promotions', title: 'Promotions', description: 'Promotion history', icon: '↑', color: 'accent' },
  { slug: 'training', title: 'Training schedules', description: 'Sessions assigned to your batches', icon: '▷', color: 'cyan' },
  { slug: 'matches-sessions', title: 'Matches and sessions', description: 'Review scheduled academy sessions', icon: '◷', color: 'warning' },
  { slug: 'diet', title: 'Diet plans', description: 'Assigned meal plans', icon: '◌', color: 'success' },
  { slug: 'feedback', title: 'Parent feedback', description: 'Feedback history', icon: '◎', color: 'warning' },
  { slug: 'tournaments', title: 'Tournaments', description: 'Academy events', icon: '◇', color: 'accent' },
  { slug: 'notifications', title: 'Notifications', description: 'Academy updates', icon: '◉', color: 'cyan' },
];

const familyModules = [
  { slug: 'training', title: 'Training content', description: 'Academy updates and shared activities', icon: '▷', color: 'cyan' },
  { slug: 'feedback', title: 'Feedback history', description: 'Your messages and academy responses', icon: '◎', color: 'warning' },
  { slug: 'tournaments', title: 'Tournaments', description: 'Events linked to your student profile', icon: '◇', color: 'accent' },
  { slug: 'notifications', title: 'Notifications', description: 'Updates sent to your account', icon: '◉', color: 'cyan' },
];

const managementModules = [
  { slug: 'students', title: 'Students', description: 'Browse authorized student records', icon: '◉', color: 'cyan' },
  { slug: 'batches', title: 'Batches', description: 'Review academy batches', icon: '▦', color: 'accent' },
  { slug: 'attendance-history', title: 'Attendance', description: 'Review attendance records', icon: '✓', color: 'success' },
  { slug: 'promotions', title: 'Promotions', description: 'Review and approve promotion requests', icon: '↑', color: 'accent' },
  { slug: 'sports', title: 'Sports', description: 'Review active sports and programs', icon: '◇', color: 'warning' },
  { slug: 'branches', title: 'Branches', description: 'Review authorized academy locations', icon: '⌖', color: 'cyan' },
  { slug: 'payments', title: 'Fees and payments', description: 'Review fee and payment records', icon: '$', color: 'success' },
  { slug: 'tournaments', title: 'Tournaments', description: 'Browse academy events', icon: '◇', color: 'accent' },
  { slug: 'certificates', title: 'Certificates', description: 'Browse issued certificates', icon: '☆', color: 'warning' },
  { slug: 'notifications', title: 'Notifications', description: 'Updates sent to your account', icon: '◉', color: 'cyan' },
];

const superAdminModules = [
  ...managementModules,
  { slug: 'users', title: 'User accounts', description: 'Review academy account records', icon: '♙', color: 'cyan' },
];

const sportsInChargeModules = [
  { slug: 'admission-approvals', title: 'Admission approvals', description: 'Review pending sport and branch approvals', icon: '✓', color: 'accent' },
  { slug: 'tournaments', title: 'Tournaments', description: 'Browse and manage authorized events', icon: '◇', color: 'warning' },
  { slug: 'certificates', title: 'Certificates', description: 'Browse issued certificates', icon: '☆', color: 'success' },
  { slug: 'notifications', title: 'Notifications', description: 'Updates sent to your account', icon: '◉', color: 'cyan' },
];

const enquiryModules = [
  { slug: 'crm-enquiries', title: 'Enquiries', description: 'Search and follow up on visible enquiries', icon: '⌕', color: 'cyan' },
  { slug: 'crm-follow-ups-today', title: 'Due today', description: 'Follow-ups scheduled for today', icon: '◷', color: 'warning' },
  { slug: 'crm-follow-ups-upcoming', title: 'Upcoming follow-ups', description: 'Plan upcoming family contacts', icon: '→', color: 'accent' },
  { slug: 'crm-follow-ups-overdue', title: 'Overdue follow-ups', description: 'Follow-ups that need attention', icon: '!', color: 'danger' },
  { slug: 'notifications', title: 'Notifications', description: 'Updates sent to your account', icon: '◉', color: 'cyan' },
];

const modulesByRole = {
  super_admin: superAdminModules,
  admin: managementModules,
  sports_in_charge: sportsInChargeModules,
  enquiry_executive: enquiryModules,
};

export default function MoreScreen() {
  const { colors, isDark, setMode } = useTheme();
  const notify = useNotifications();
  const [hasSession, setHasSession] = useState(false);
  const [user, setUser] = useState(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    Promise.all([getSessionToken(), getSessionUser()]).then(([token, currentUser]) => {
      if (active) {
        setHasSession(Boolean(token));
        setUser(currentUser);
      }
    }).catch((error) => console.error('Unable to load the saved account profile.', error));
    return () => { active = false; };
  }, []));

  const handleAccount = async () => {
    if (!hasSession) {
      router.push('/login');
      return;
    }
    try {
      await signOut();
    } catch (error) {
      await clearSessionToken();
      notify(`Signed out on this device, but server sign-out could not be confirmed: ${error.message}`, 'error');
    }
    setHasSession(false);
    setUser(null);
    router.replace('/login');
  };

  const modules = user?.role === 'parent' || user?.role === 'student'
    ? familyModules
    : modulesByRole[user?.role] || coachModules;

  return (
    <Page>
      <Label color={colors.accent}>{user?.role === 'parent' || user?.role === 'student' ? 'FAMILY PORTAL' : 'YOUR WORKSPACE'}</Label>
      <Heading>More</Heading>
      <Text style={[styles.subtitle, { color: colors.textMuted }]}>{user?.role === 'parent' || user?.role === 'student' ? 'Academy resources for your linked student profile.' : 'Tools for running great sessions.'}</Text>

      <Card onPress={handleAccount} style={styles.profileCard} accessibilityLabel={hasSession ? 'Sign out of staff account' : 'Open staff sign in'}>
        <View style={[styles.avatar, { backgroundColor: colors.surfaceRaised }]}><Text style={[styles.avatarText, { color: colors.accent }]}>KP</Text></View>
        <View style={{ flex: 1, gap: 4 }}>
        <Text style={[styles.profileName, { color: colors.text }]}>{hasSession ? user?.name || 'Signed-in academy account' : 'Academy profile'}</Text>
        <Text style={[styles.profileMeta, { color: colors.textMuted }]}>{hasSession ? `${user?.role || 'account'} · Tap to sign out securely` : apiConfig.isConfigured ? 'Tap to sign in' : 'Academy account not connected'}</Text>
        </View>
        <Text style={{ color: colors.textMuted, fontSize: 20 }}>›</Text>
      </Card>

      <View style={styles.sectionHeader}><Label>{user?.role === 'parent' || user?.role === 'student' ? 'FAMILY RESOURCES' : user?.role === 'coach' ? 'COACH TOOLS' : 'AUTHORIZED MODULES'}</Label><Text style={[styles.count, { color: colors.textMuted }]}>{String(modules.length).padStart(2, '0')} MODULES</Text></View>
      {modules.map((item) => {
        const color = colors[item.color] || colors.accent;
        return (
          <Pressable key={item.slug} onPress={() => router.push(`/module/${item.slug}`)} accessibilityRole="button">
            <Card style={styles.moduleRow}>
              <View style={[styles.moduleIcon, { backgroundColor: `${color}18` }]}><Text style={{ color, fontSize: 18, fontWeight: '800' }}>{item.icon}</Text></View>
              <View style={styles.moduleCopy}><Text style={[styles.moduleTitle, { color: colors.text }]}>{item.title}</Text><Text style={[styles.moduleDescription, { color: colors.textMuted }]}>{item.description}</Text></View>
              <Text style={[styles.chevron, { color: colors.textMuted }]}>›</Text>
            </Card>
          </Pressable>
        );
      })}

      <Card style={styles.settingsCard}>
        <View style={{ flex: 1 }}><Label>APPEARANCE</Label><Text style={[styles.settingTitle, { color: colors.text }]}>Color mode</Text><Text style={[styles.profileMeta, { color: colors.textMuted }]}>Use the system palette in either theme.</Text></View>
        <View style={[styles.modePill, { backgroundColor: colors.surfaceRaised }]}>
          <Pressable onPress={() => setMode('light')} accessibilityRole="button" accessibilityLabel="Use light mode" style={[styles.modeButton, !isDark && { backgroundColor: colors.surface }]}><Text style={{ color: !isDark ? colors.accent : colors.textMuted, fontWeight: '800' }}>☼</Text></Pressable>
          <Pressable onPress={() => setMode('dark')} accessibilityRole="button" accessibilityLabel="Use dark mode" style={[styles.modeButton, isDark && { backgroundColor: colors.surface }]}><Text style={{ color: isDark ? colors.accent : colors.textMuted, fontWeight: '800' }}>◐</Text></Pressable>
        </View>
      </Card>

      <View style={[styles.connection, { borderColor: colors.border }]}>
        <View style={[styles.connectionDot, { backgroundColor: apiConfig.isConfigured ? colors.success : colors.warning }]} />
        <Text style={[styles.connectionText, { color: colors.textMuted }]}>{apiConfig.isConfigured ? 'API URL configured' : 'Backend setup required'}</Text>
        <Symbol color={colors.textMuted}>ⓘ</Symbol>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  subtitle: { fontSize: 13, marginTop: -10 },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 14, fontWeight: '900' },
  profileName: { fontSize: 14, fontWeight: '800' },
  profileMeta: { fontSize: 10, marginTop: 3 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  count: { fontSize: 9, fontWeight: '800', letterSpacing: 0.7 },
  moduleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  moduleIcon: { width: 39, height: 39, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  moduleCopy: { flex: 1, gap: 4 },
  moduleTitle: { fontSize: 13, fontWeight: '800' },
  moduleDescription: { fontSize: 10 },
  chevron: { fontSize: 22, fontWeight: '500' },
  settingsCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  settingTitle: { fontSize: 14, fontWeight: '800', marginTop: 6 },
  modePill: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 12 },
  modeButton: { width: 34, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  connection: { minHeight: 42, borderTopWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 12 },
  connectionDot: { width: 7, height: 7, borderRadius: 5 },
  connectionText: { flex: 1, fontSize: 10, fontWeight: '700' },
});
