import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { ActionButton, Card, Heading, Label, Page } from '../components/UI';
import { useTheme } from '../theme/ThemeContext';
import { apiConfig, clearSessionToken, signIn } from '../services/api';

const accountTypes = [
  { value: 'coach', title: 'Coach' },
  { value: 'parent', title: 'Parent' },
];

function isAllowedRole(user, accessType) {
  const role = user?.role?.slug || user?.role?.name || user?.role || user?.roles?.[0]?.name || '';
  const normalize = (value) => String(value).toLowerCase().replace(/[\s-]+/g, '_').trim();
  return normalize(role) === normalize(accessType);
}

export default function LoginScreen() {
  const { colors, isDark, toggleMode } = useTheme();
  const [accessType, setAccessType] = useState('coach');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const selectedAccountType = accountTypes.find((accountType) => accountType.value === accessType);
  const isFamilyAccess = accessType === 'parent';

  const submit = async () => {
    setError('');
    if (!identifier.trim() || !password) {
      setError('Enter your email or mobile number and password.');
      return;
    }
    if (!apiConfig.isConfigured) {
      setError(apiConfig.configurationError || 'Academy server is not configured. Set EXPO_PUBLIC_API_BASE_URL in mobile/.env for this environment.');
      return;
    }
    setBusy(true);
    try {
      const user = await signIn(identifier.trim(), password, accessType);
      if (!isAllowedRole(user, accessType)) {
        await clearSessionToken();
        setError(`Choose ${selectedAccountType?.title || 'the matching account type'} for this account.`);
        return;
      }
      router.replace('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page contentStyle={styles.loginContent}>
      <View style={styles.topRow}>
        <View style={styles.brandGroup}>
          <View style={[styles.mark, { backgroundColor: colors.accent }]}><Text style={[styles.markText, { color: colors.accentText }]}>KP</Text></View>
          <View><Text style={[styles.brand, { color: colors.text }]}>KIDS PRO</Text><Text style={[styles.brandSub, { color: colors.textMuted }]}>SPORTS ACADEMY</Text></View>
        </View>
        <Pressable onPress={toggleMode} accessibilityRole="button" accessibilityLabel={`Switch to ${isDark ? 'light' : 'dark'} mode`}><Text style={{ color: colors.accent, fontSize: 20 }}>{isDark ? '☼' : '◐'}</Text></Pressable>
      </View>

      <View style={styles.intro}>
        <Label color={colors.accent}>{`${selectedAccountType?.title || 'ACADEMY'} ACCESS`.toUpperCase()}</Label>
        <Heading style={styles.title}>Welcome back.</Heading>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          {isFamilyAccess ? 'Sign in to view linked student profiles and academy updates.' : 'Sign in to open your authorized academy workspace.'}
        </Text>
      </View>

      <Card style={styles.form}>
        <Label>CHOOSE YOUR ROLE</Label>
        <View style={styles.accessOptions}>
          {accountTypes.map((option) => {
            const active = accessType === option.value;
            return (
              <Pressable
                key={option.value}
                onPress={() => setAccessType(option.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.accessOption, { backgroundColor: active ? colors.surfaceRaised : colors.input, borderColor: active ? colors.accent : colors.border }]}
              >
                <Text style={{ color: active ? colors.accent : colors.textMuted, fontSize: 10, fontWeight: '800', textAlign: 'center' }}>{option.title}</Text>
              </Pressable>
            );
          })}
        </View>
        <Label>EMAIL OR MOBILE NUMBER</Label>
        <TextInput
          value={identifier}
          onChangeText={setIdentifier}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          placeholder="name@academy.com"
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { color: colors.text, backgroundColor: colors.input, borderColor: colors.border }]}
          accessibilityLabel="Email or mobile number"
        />
        <Label>PASSWORD</Label>
        <View style={[styles.passwordWrap, { backgroundColor: colors.input, borderColor: colors.border }]}>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            placeholder="Enter your password"
            placeholderTextColor={colors.textMuted}
            style={[styles.passwordInput, { color: colors.text }]}
            accessibilityLabel="Password"
          />
          <Pressable onPress={() => setShowPassword((value) => !value)} accessibilityRole="button" accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}>
            <Text style={[styles.showPassword, { color: colors.cyan }]}>{showPassword ? 'HIDE' : 'SHOW'}</Text>
          </Pressable>
        </View>

        {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
        <ActionButton title="SIGN IN  →" onPress={submit} busy={busy} style={styles.signIn} />
        <Pressable onPress={() => router.push('/forgot-password')} style={styles.forgot} accessibilityRole="button"><Text style={{ color: colors.cyan, fontSize: 12, fontWeight: '800' }}>Forgot password?</Text></Pressable>
      </Card>

      <View style={[styles.infoBox, { backgroundColor: colors.surfaceRaised }]}>
        <Text style={{ color: colors.accent, fontSize: 15, fontWeight: '900' }}>i</Text>
        <Text style={[styles.infoText, { color: colors.textMuted }]}>
          {apiConfig.isConfigured
            ? isFamilyAccess
              ? `Sign in with your linked academy ${selectedAccountType?.title || 'family'} account.`
              : `Sign in with your authorized ${selectedAccountType?.title || 'academy'} account.`
            : 'Connect your academy’s Laravel API to enable sign-in.'}
        </Text>
      </View>
      <Text style={[styles.footer, { color: colors.textMuted }]}>SECURE ACADEMY PORTAL  ·  KPSA</Text>
    </Page>
  );
}

const styles = StyleSheet.create({
  loginContent: { flexGrow: 1, justifyContent: 'center', gap: 22, paddingTop: 12, paddingBottom: 16 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandGroup: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  markText: { fontSize: 13, fontWeight: '900' },
  brand: { fontSize: 13, fontWeight: '900', letterSpacing: 1.1 },
  brandSub: { fontSize: 8, fontWeight: '700', letterSpacing: 1, marginTop: 2 },
  intro: { gap: 8, marginTop: 9 },
  title: { fontSize: 31 },
  subtitle: { fontSize: 13, lineHeight: 19, maxWidth: 310 },
  form: { gap: 9, padding: 17 },
  accessOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 5 },
  accessOption: { flexGrow: 1, flexBasis: '47%', minHeight: 44, justifyContent: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 8 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 13, paddingHorizontal: 13, fontSize: 13, marginBottom: 5 },
  passwordWrap: { minHeight: 48, borderWidth: 1, borderRadius: 13, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', marginBottom: 5 },
  passwordInput: { flex: 1, fontSize: 13, minHeight: 46 },
  showPassword: { fontSize: 9, fontWeight: '900', letterSpacing: 0.6, paddingVertical: 10, paddingLeft: 8 },
  error: { fontSize: 11, lineHeight: 16 },
  signIn: { marginTop: 4 },
  forgot: { alignSelf: 'center', padding: 8 },
  infoBox: { flexDirection: 'row', gap: 10, padding: 13, borderRadius: 14 },
  infoText: { flex: 1, fontSize: 11, lineHeight: 17 },
  footer: { textAlign: 'center', fontSize: 9, letterSpacing: 1, fontWeight: '700' },
});
