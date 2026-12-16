import React, { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Card, Label, Page, ScreenHeader, Symbol } from '../../components/UI';
import { useNotifications } from '../../components/NotificationProvider';
import { useTheme } from '../../theme/ThemeContext';
import { apiConfig, fetchDashboard, getSessionToken, getSessionUser, signOut } from '../../services/api';

const coachModules = [
  { slug: 'attendance', title: 'Attendance', description: 'Sessions and attendance records', icon: '✓', color: 'success', route: '/attendance' },
  { slug: 'students', title: 'Students', description: 'Assigned roster and player profiles', icon: '◉', color: 'cyan', route: '/students' },
  { slug: 'batches', title: 'Batches', description: 'Your assigned training groups', icon: '▦', color: 'accent', route: '/batches' },
  { slug: 'performance', title: 'Performance', description: 'Assessments and progress', icon: '↗', color: 'cyan' },
  { slug: 'promotions', title: 'Promotions', description: 'Promotion history', icon: '↑', color: 'accent' },
  { slug: 'diet-plans', title: 'Diet Plans', description: 'Unified diet, training and nutrition workspace', icon: '◌', color: 'success' },
  { slug: 'training', title: 'Training', description: 'Review assigned training sessions', icon: '◷', color: 'warning' },
  { slug: 'feedback', title: 'Parent feedback', description: 'Feedback history', icon: '◎', color: 'warning' },
  { slug: 'tournaments', title: 'Tournaments', description: 'Academy events', icon: '◇', color: 'accent' },
  { slug: 'notifications', title: 'Notifications', description: 'Academy updates', icon: '◉', color: 'cyan' },
];

const familyModules = [
  { slug: 'attendance', title: 'Attendance', description: 'Linked child attendance history and leave', icon: '✓', color: 'success', route: '/attendance' },
  { slug: 'schedule', title: 'Training schedule', description: 'Sessions for your linked child', icon: '◷', color: 'cyan', route: '/schedule' },
  { slug: 'training', title: 'Communication', description: 'Messages and shared academy updates', icon: '◎', color: 'cyan' },
  { slug: 'feedback', title: 'Feedback history', description: 'Your messages and academy responses', icon: '◎', color: 'warning' },
  { slug: 'tournaments', title: 'Tournaments', description: 'Events linked to your student profile', icon: '◇', color: 'accent' },
  { slug: 'notifications', title: 'Notifications', description: 'Updates sent to your account', icon: '◉', color: 'cyan' },
];

const familyStudentModules = [
  { slug: 'diet', title: 'Diet Plans', description: 'Assigned meal plans and guidance', icon: '◌', color: 'success', studentScoped: true },
  { slug: 'performance', title: 'Performance', description: 'Assessments and progress history', icon: '↗', color: 'cyan', studentScoped: true },
  { slug: 'promotions', title: 'Promotions', description: 'Promotion history and status', icon: '↑', color: 'accent', studentScoped: true },
  { slug: 'payments', title: 'Fees and payments', description: 'Review fees and payment history', icon: '$', color: 'success', studentScoped: true },
  { slug: 'certificates', title: 'Certificates', description: 'Certificates issued to your student', icon: '☆', color: 'warning', studentScoped: true },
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
  const { colors } = useTheme();
  const notify = useNotifications();
  const [hasSession, setHasSession] = useState(false);
  const [user, setUser] = useState(null);
  const [children, setChildren] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const isParent = user?.role === 'parent';

  useFocusEffect(useCallback(() => {
    let active = true;
    const loadAccount = async () => {
      try {
        const [token, currentUser] = await Promise.all([getSessionToken(), getSessionUser()]);
        if (!active) return;
        setHasSession(Boolean(token));
        setUser(currentUser);
        setChildren([]);

        if (currentUser?.role !== 'parent') {
          setSelectedStudentId('');
          return;
        }

        try {
          const payload = await fetchDashboard();
          if (!active) return;
          const data = payload?.data || payload;
          const linkedChildren = Array.isArray(data?.children)
            ? data.children.map((row) => row?.student || row).filter((student) => student?.id != null)
            : [];
          setChildren(linkedChildren);
          setSelectedStudentId((current) => (
            linkedChildren.some((student) => String(student.id) === current)
              ? current
              : String(linkedChildren[0]?.id || '')
          ));
        } catch (error) {
          if (active) console.error('Unable to load linked student profiles for More modules.', error);
        }
      } catch (error) {
        if (active) console.error('Unable to load the saved account profile.', error);
      }
    };
    loadAccount();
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
      notify(`Sign-out could not be completed. Check your connection and try again: ${error.message}`, 'error');
      return;
    }
    setHasSession(false);
    setUser(null);
    setChildren([]);
    setSelectedStudentId('');
    router.replace('/login');
  };

  const confirmSignOut = () => {
    Alert.alert(
      'Sign out?',
      'You will need to sign in again to access your academy account.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: handleAccount },
      ],
    );
  };

  const selectedChild = children.find((student) => String(student.id) === selectedStudentId);
  const modules = isParent
    ? [...familyModules, ...(selectedChild ? familyStudentModules : [])]
    : modulesByRole[user?.role] || coachModules;
  const visibleModules = [...modules, { slug: 'settings', title: 'Settings', description: 'Profile, password and app preferences', icon: '⚙', color: 'accent', route: '/settings' }];

  const openModule = (item) => {
    if (item.route) {
      router.push(item.route);
      return;
    }
    if (item.slug === 'diet-plans') {
      router.push('/diet-plans');
      return;
    }
    const params = { slug: item.slug };
    if (isParent && item.studentScoped && selectedChild) params.studentId = String(selectedChild.id);
    router.push({ pathname: '/module/[slug]', params });
  };

  return (
    <Page>
      <ScreenHeader
        eyebrow={isParent ? 'FAMILY PORTAL' : 'YOUR WORKSPACE'}
        title="More"
        subtitle={isParent ? 'Academy resources for your linked student profile.' : 'Tools for running great sessions.'}
      />

      <Card onPress={hasSession ? confirmSignOut : handleAccount} style={styles.profileCard} accessibilityLabel={hasSession ? 'Sign out of academy account' : 'Open academy sign in'}>
        <View style={[styles.avatar, { backgroundColor: colors.surfaceRaised }]}><Text style={[styles.avatarText, { color: colors.accent }]}>KP</Text></View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[styles.profileName, { color: colors.text }]}>{hasSession ? user?.name || 'Signed-in academy account' : 'Academy profile'}</Text>
          <Text style={[styles.profileMeta, { color: colors.textMuted }]}>{hasSession ? `${user?.role || 'account'} · Tap to sign out securely` : apiConfig.isConfigured ? 'Tap to sign in' : 'Academy account not connected'}</Text>
        </View>
        <Text style={{ color: colors.textMuted, fontSize: 20 }}>›</Text>
      </Card>

      {isParent && children.length > 1 ? (
        <View style={styles.childSelector}>
          <Label>SELECT LINKED STUDENT</Label>
          <View style={styles.childOptions}>
            {children.map((student) => {
              const selected = String(student.id) === selectedStudentId;
              return (
                <Pressable
                  key={student.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setSelectedStudentId(String(student.id))}
                  style={[styles.childOption, { backgroundColor: selected ? colors.accent : colors.surface, borderColor: selected ? colors.accent : colors.border }]}
                >
                  <Text numberOfLines={1} style={{ color: selected ? colors.accentText : colors.text, fontSize: 11, fontWeight: '800' }}>{student.name || 'Student'}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={styles.sectionHeader}><Label>{isParent ? 'FAMILY RESOURCES' : user?.role === 'coach' ? 'COACH TOOLS' : 'AUTHORIZED MODULES'}</Label><Text style={[styles.count, { color: colors.textMuted }]}>{String(visibleModules.length).padStart(2, '0')} MODULES</Text></View>
      <View style={styles.moduleGrid}>
      {visibleModules.map((item) => {
        const color = colors[item.color] || colors.accent;
        return (
          <Pressable key={item.slug} onPress={() => openModule(item)} accessibilityRole="button" accessibilityLabel={`Open ${item.title}`} style={styles.moduleCell}>
            <Card style={styles.moduleTile}>
              <View style={[styles.moduleIcon, { backgroundColor: `${color}18` }]}><Text style={{ color, fontSize: 18, fontWeight: '800' }}>{item.icon}</Text></View>
              <Text style={[styles.moduleTitle, { color: colors.text }]}>{item.title}</Text>
              <Text style={[styles.moduleDescription, { color: colors.textMuted }]}>{item.description}</Text>
            </Card>
          </Pressable>
        );
      })}
      </View>

      <View style={[styles.connection, { borderColor: colors.border }]}>
        <View style={[styles.connectionDot, { backgroundColor: apiConfig.isConfigured ? colors.success : colors.warning }]} />
        <Text style={[styles.connectionText, { color: colors.textMuted }]}>{apiConfig.isConfigured ? 'API URL configured' : 'Backend setup required'}</Text>
        <Symbol color={colors.textMuted}>ⓘ</Symbol>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 14, fontWeight: '900' },
  profileName: { fontSize: 14, fontWeight: '800' },
  profileMeta: { fontSize: 10, marginTop: 3 },
  childSelector: { gap: 9 },
  childOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  childOption: { minHeight: 40, maxWidth: '100%', justifyContent: 'center', borderRadius: 12, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 8 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  count: { fontSize: 9, fontWeight: '800', letterSpacing: 0.7 },
  moduleGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 9 },
  moduleCell: { flexBasis: '48%', flexGrow: 1, maxWidth: '49%', minWidth: 0 },
  moduleTile: { minHeight: 142, padding: 13, gap: 8, borderRadius: 17 },
  moduleIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  moduleTitle: { fontSize: 12, fontWeight: '800' },
  moduleDescription: { fontSize: 10, lineHeight: 14 },
  connection: { minHeight: 44, borderTopWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 12 },
  connectionDot: { width: 7, height: 7, borderRadius: 5 },
  connectionText: { flex: 1, fontSize: 10, fontWeight: '700' },
});
