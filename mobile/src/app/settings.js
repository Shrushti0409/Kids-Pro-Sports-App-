import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Card, Heading, Label, Page } from '../components/UI';
import { useNotifications } from '../components/NotificationProvider';
import { useTheme } from '../theme/ThemeContext';
import {
  apiConfig,
  getSessionUser,
  hasRegisteredPushNotifications,
  registerPushNotifications,
  unregisterPushNotifications,
  updateAccountPassword,
  updateAccountProfile,
} from '../services/api';

export default function SettingsScreen() {
  const { colors, isDark, setMode } = useTheme();
  const notify = useNotifications();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState({ name: '', email: '', mobile_number: '', address: '' });
  const [password, setPassword] = useState({ current_password: '', password: '', password_confirmation: '' });
  const [pushEnabled, setPushEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState('');

  useFocusEffect(useCallback(() => {
    let active = true;
    Promise.all([getSessionUser(), hasRegisteredPushNotifications()]).then(([savedUser, hasPush]) => {
      if (!active) return;
      setUser(savedUser);
      setProfile({
        name: savedUser?.name || '',
        email: savedUser?.email || '',
        mobile_number: savedUser?.mobile_number || '',
        address: savedUser?.address || '',
      });
      setPushEnabled(hasPush);
    }).catch((error) => {
      if (active) notify(`Could not load account settings: ${error.message}`, 'error');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [notify]));

  const saveProfile = async () => {
    setSaving('profile');
    try {
      const savedUser = await updateAccountProfile(profile);
      setUser(savedUser);
      setProfile({
        name: savedUser?.name || profile.name,
        email: savedUser?.email || profile.email,
        mobile_number: savedUser?.mobile_number || profile.mobile_number,
        address: savedUser?.address || profile.address,
      });
      notify('Profile saved.', 'success');
    } catch (error) {
      notify(`Could not save your profile: ${error.message}`, 'error');
    } finally {
      setSaving('');
    }
  };

  const savePassword = async () => {
    if (password.password !== password.password_confirmation) {
      notify('New password and confirmation do not match.', 'error');
      return;
    }
    setSaving('password');
    try {
      await updateAccountPassword(password);
      setPassword({ current_password: '', password: '', password_confirmation: '' });
      notify('Password changed.', 'success');
    } catch (error) {
      notify(`Could not change your password: ${error.message}`, 'error');
    } finally {
      setSaving('');
    }
  };

  const togglePush = async () => {
    setSaving('push');
    try {
      if (pushEnabled) {
        await unregisterPushNotifications();
        setPushEnabled(false);
        notify('Push notifications disabled on this device.', 'success');
      } else {
        await registerPushNotifications();
        setPushEnabled(true);
        notify('Push notifications enabled.', 'success');
      }
    } catch (error) {
      notify(error.message, 'error');
    } finally {
      setSaving('');
    }
  };

  if (loading) return <Page><ActivityIndicator color={colors.accent} style={{ padding: 32 }} /></Page>;

  return (
    <Page>
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back to more"><Text style={[styles.back, { color: colors.cyan }]}>‹  MORE</Text></Pressable>
      <Label color={colors.accent}>ACCOUNT & APP</Label>
      <Heading>Settings</Heading>
      <Text style={[styles.subtitle, { color: colors.textMuted }]}>Manage your account and this device. Academy policy settings are managed by authorized staff on the website.</Text>

      <Card style={styles.section}>
        <Label>ACCOUNT PROFILE</Label>
        <Text style={[styles.caption, { color: colors.textMuted }]}>{user?.role || 'Academy account'}</Text>
        <TextInput accessibilityLabel="Your name" autoComplete="name" onChangeText={(name) => setProfile((current) => ({ ...current, name }))} placeholder="Name" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} value={profile.name} />
        <TextInput accessibilityLabel="Email address" autoComplete="email" keyboardType="email-address" onChangeText={(email) => setProfile((current) => ({ ...current, email }))} placeholder="Email" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} value={profile.email} />
        <TextInput accessibilityLabel="Mobile number" autoComplete="tel" keyboardType="phone-pad" maxLength={32} onChangeText={(mobile_number) => setProfile((current) => ({ ...current, mobile_number }))} placeholder="Mobile number" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} value={profile.mobile_number} />
        <TextInput accessibilityLabel="Home address" autoComplete="street-address" maxLength={2000} multiline onChangeText={(address) => setProfile((current) => ({ ...current, address }))} placeholder="Home address" placeholderTextColor={colors.textMuted} style={[styles.input, styles.addressInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]} textAlignVertical="top" value={profile.address} />
        <ActionButton colors={colors} disabled={saving !== '' || !profile.name.trim() || !profile.email.trim()} label={saving === 'profile' ? 'SAVING…' : 'SAVE PROFILE'} onPress={saveProfile} />
      </Card>

      <Card style={styles.section}>
        <Label>CHANGE PASSWORD</Label>
        {[
          ['current_password', 'Current password'],
          ['password', 'New password'],
          ['password_confirmation', 'Confirm new password'],
        ].map(([key, label]) => (
          <TextInput
            accessibilityLabel={label}
            autoComplete={key === 'current_password' ? 'current-password' : 'new-password'}
            key={key}
            onChangeText={(value) => setPassword((current) => ({ ...current, [key]: value }))}
            placeholder={label}
            placeholderTextColor={colors.textMuted}
            secureTextEntry
            style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.input }]}
            value={password[key]}
          />
        ))}
        <Text style={[styles.caption, { color: colors.textMuted }]}>Use at least 12 characters with uppercase, lowercase, a number, and a symbol.</Text>
        <ActionButton colors={colors} disabled={saving !== '' || !password.current_password || !password.password || !password.password_confirmation} label={saving === 'password' ? 'UPDATING…' : 'CHANGE PASSWORD'} onPress={savePassword} />
      </Card>

      <Card style={styles.section}>
        <Label>NOTIFICATIONS</Label>
        <Text style={[styles.optionTitle, { color: colors.text }]}>Academy updates</Text>
        <Text style={[styles.caption, { color: colors.textMuted }]}>The in-app notification list remains available. Push alerts can show a private generic preview and open the academy account.</Text>
        <ActionButton colors={colors} disabled={saving !== '' || !apiConfig.isConfigured || (!pushEnabled && !apiConfig.pushNotificationsAvailable)} label={saving === 'push' ? 'UPDATING…' : pushEnabled ? 'DISABLE PUSH ON THIS DEVICE' : 'ENABLE PUSH ON THIS DEVICE'} onPress={togglePush} />
        {!pushEnabled && <Text style={[styles.caption, { color: colors.warningText }]}>{apiConfig.pushNotificationsAvailable ? 'Push requires notification permission and a native build.' : 'Push setup requires a physical device and EXPO_PUBLIC_EAS_PROJECT_ID in the mobile environment.'}</Text>}
      </Card>

      <Card style={styles.row}>
        <View style={{ flex: 1 }}>
          <Label>APPEARANCE</Label>
          <Text style={[styles.optionTitle, { color: colors.text }]}>Color mode</Text>
          <Text style={[styles.caption, { color: colors.textMuted }]}>Uses the academy’s existing light or dark palette.</Text>
        </View>
        <View style={[styles.modeGroup, { backgroundColor: colors.surfaceRaised }]}>
          <ModeButton active={!isDark} colors={colors} label="Light" onPress={() => setMode('light')} />
          <ModeButton active={isDark} colors={colors} label="Dark" onPress={() => setMode('dark')} />
        </View>
      </Card>

      <View style={[styles.connection, { borderColor: colors.border }]}>
        <View style={[styles.dot, { backgroundColor: apiConfig.isConfigured ? colors.success : colors.warning }]} />
        <Text style={[styles.caption, { color: colors.textMuted }]}>{apiConfig.isConfigured ? 'Connected to academy API configuration' : 'Academy API setup is required'}</Text>
      </View>
    </Page>
  );
}

function ActionButton({ colors, disabled, label, onPress }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.action, { backgroundColor: colors.accent, opacity: disabled ? 0.55 : 1 }]}>
      <Text style={{ color: colors.accentText, fontSize: 10, fontWeight: '900' }}>{label}</Text>
    </Pressable>
  );
}

function ModeButton({ active, colors, label, onPress }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.modeButton, { backgroundColor: active ? colors.surface : 'transparent' }]}>
      <Text style={{ color: active ? colors.accent : colors.textMuted, fontSize: 10, fontWeight: '800' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: { fontSize: 12, fontWeight: '800', minHeight: 44, paddingVertical: 3 },
  subtitle: { fontSize: 12, lineHeight: 18, marginTop: -10 },
  section: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  caption: { fontSize: 10, lineHeight: 15 },
  optionTitle: { fontSize: 13, fontWeight: '800', marginTop: 6 },
  input: { minHeight: 44, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontSize: 12 },
  addressInput: { minHeight: 88, paddingVertical: 12 },
  action: { minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  modeGroup: { flexDirection: 'row', gap: 3, borderRadius: 12, padding: 4 },
  modeButton: { minWidth: 58, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  connection: { minHeight: 44, borderTopWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 12 },
  dot: { width: 7, height: 7, borderRadius: 5 },
});
