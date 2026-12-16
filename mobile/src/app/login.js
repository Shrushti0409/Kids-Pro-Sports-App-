import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { ActionButton, Card, Heading, Label, Page } from '../components/UI';
import { useTheme } from '../theme/ThemeContext';
import { apiConfig, clearSessionToken, signIn } from '../services/api';

const accountTypes = [
  { value: 'parent', title: 'Parent Login' },
  { value: 'coach', title: 'Coach Login' },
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
          <View style={[styles.mark, { backgroundColor: colors.highlight }]}><Text style={[styles.markText, { color: colors.highlightText }]}>KP</Text></View>
          <View><Text style={[styles.brand, { color: colors.text }]}>KIDS PRO</Text><Text style={[styles.brandSub, { color: colors.textMuted }]}>SPORTS ACADEMY</Text><Text style={[styles.brandTagline, { color: colors.textMuted }]}>BUILDING CHAMPIONS, SHAPING FUTURES</Text></View>
        </View>
        <Pressable onPress={toggleMode} accessibilityRole="button" accessibilityLabel={`Switch to ${isDark ? 'light' : 'dark'} mode`} style={styles.themeButton}><Text style={{ color: colors.accent, fontSize: 20 }}>{isDark ? '☼' : '◐'}</Text></Pressable>
      </View>

      <View style={[styles.loginHero, { backgroundColor: colors.hero, borderColor: colors.hero }]}>
        <View pointerEvents="none" style={[styles.heroOrb, styles.heroOrbLarge, { backgroundColor: colors.accent }]} />
        <View pointerEvents="none" style={[styles.heroOrb, styles.heroOrbSmall, { backgroundColor: colors.highlight }]} />
        <View style={styles.heroTop}>
          <Label color={colors.highlight}>PLAY · LEARN · GROW</Label>
          <View style={[styles.heroSeason, { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
            <View style={[styles.heroDot, { backgroundColor: colors.highlight }]} />
            <Text style={[styles.heroSeasonText, { color: colors.heroMuted }]}>KPSA PORTAL</Text>
          </View>
        </View>
        <Heading style={[styles.title, { color: colors.heroText }]}>Train hard. Dream big.</Heading>
        <Text style={[styles.subtitle, { color: colors.heroMuted }]}>
          {isFamilyAccess
            ? 'Your family’s next win starts here. View linked profiles and academy updates.'
            : 'Your coaching day starts here. Open your authorized academy workspace.'}
        </Text>
        <Text style={[styles.heroTagline, { color: colors.highlight }]}>BUILDING CHAMPIONS, SHAPING FUTURES</Text>
        <View style={[styles.heroRule, { backgroundColor: 'rgba(255,255,255,0.2)' }]} />
        <Label color={colors.highlight}>{`${selectedAccountType?.title || 'ACADEMY'} ACCESS`.toUpperCase()}</Label>
      </View>

      <Card style={styles.form}>
        <Label>WELCOME TO YOUR TEAM</Label>
        <View style={styles.accessOptions}>
          {accountTypes.map((option) => {
            const active = accessType === option.value;
            return (
              <Pressable
                key={option.value}
                onPress={() => setAccessType(option.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.accessOption, { backgroundColor: active ? colors.accent : colors.input, borderColor: active ? colors.accent : colors.border }]}
              >
                <Text style={{ color: active ? colors.accentText : colors.text, fontSize: 12, fontWeight: '900', textAlign: 'center' }}>{option.title}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[styles.formTitle, { color: colors.text }]}>{isFamilyAccess ? 'Parent sign in' : 'Coach sign in'}</Text>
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
          <Pressable onPress={() => setShowPassword((value) => !value)} accessibilityRole="button" accessibilityLabel={showPassword ? 'Hide password' : 'Show password'} style={styles.showPasswordButton}>
            <Text style={[styles.showPassword, { color: colors.cyan }]}>{showPassword ? 'HIDE' : 'SHOW'}</Text>
          </Pressable>
        </View>

        {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.dangerText }]}>{error}</Text> : null}
        <ActionButton title="SIGN IN  →" onPress={submit} busy={busy} style={styles.signIn} />
        <Pressable onPress={() => router.push('/forgot-password')} style={styles.forgot} accessibilityRole="button"><Text style={{ color: colors.cyan, fontSize: 12, fontWeight: '800' }}>Forgot password?</Text></Pressable>
      </Card>

      <View style={[styles.infoBox, { backgroundColor: colors.surfaceRaised }]}>
        <Text style={{ color: colors.accent, fontSize: 15, fontWeight: '900' }}>i</Text>
        <Text style={[styles.infoText, { color: colors.textMuted }]}>
          {apiConfig.isConfigured
            ? isFamilyAccess
              ? 'Sign in with your linked academy parent account.'
              : `Sign in with your authorized ${selectedAccountType?.title || 'academy'} account.`
            : 'Connect your academy’s Laravel API to enable sign-in.'}
        </Text>
      </View>
      <Text style={[styles.footer, { color: colors.textMuted }]}>SECURE ACADEMY PORTAL  ·  KPSA</Text>
    </Page>
  );
}

const styles = StyleSheet.create({
  loginContent: { flexGrow: 1, justifyContent: 'center', gap: 14, paddingTop: 12, paddingBottom: 22 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandGroup: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center', shadowColor: '#092653', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 2 },
  markText: { fontSize: 14, fontWeight: '900', letterSpacing: -0.5 },
  brand: { fontSize: 13, fontWeight: '900', letterSpacing: 1.1 },
  brandSub: { fontSize: 8, fontWeight: '700', letterSpacing: 1, marginTop: 2 },
  brandTagline: { fontSize: 6, fontWeight: '800', letterSpacing: 0.55, marginTop: 4 },
  themeButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  loginHero: { gap: 10, padding: 20, borderWidth: 0, borderRadius: 24, overflow: 'hidden', minHeight: 224, justifyContent: 'center' },
  heroOrb: { position: 'absolute', borderRadius: 999, opacity: 0.3 },
  heroOrbLarge: { width: 180, height: 180, right: -75, top: -62 },
  heroOrbSmall: { width: 58, height: 58, right: 40, bottom: -27, opacity: 0.85 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  heroSeason: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 100, paddingHorizontal: 9, paddingVertical: 6 },
  heroDot: { width: 6, height: 6, borderRadius: 4 },
  heroSeasonText: { fontSize: 8, fontWeight: '900', letterSpacing: 0.8 },
  title: { fontSize: 30, lineHeight: 36, maxWidth: 290 },
  subtitle: { fontSize: 13, lineHeight: 20, maxWidth: 310 },
  heroTagline: { fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  heroRule: { height: 1, marginVertical: 3 },
  form: { gap: 11, padding: 19 },
  accessOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 5 },
  accessOption: { flexGrow: 1, flexBasis: '47%', minHeight: 54, justifyContent: 'center', borderWidth: 1, borderRadius: 15, paddingHorizontal: 8 },
  formTitle: { fontSize: 18, fontWeight: '900', marginBottom: 2 },
  input: { minHeight: 50, borderWidth: 1, borderRadius: 15, paddingHorizontal: 14, fontSize: 13, marginBottom: 5 },
  passwordWrap: { minHeight: 50, borderWidth: 1, borderRadius: 15, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', marginBottom: 5 },
  passwordInput: { flex: 1, fontSize: 13, minHeight: 46 },
  showPassword: { fontSize: 9, fontWeight: '900', letterSpacing: 0.6, paddingVertical: 10, paddingLeft: 8 },
  showPasswordButton: { minWidth: 44, minHeight: 44, justifyContent: 'center' },
  error: { fontSize: 11, lineHeight: 16 },
  signIn: { marginTop: 4 },
  forgot: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  infoBox: { flexDirection: 'row', gap: 10, padding: 13, borderRadius: 14 },
  infoText: { flex: 1, fontSize: 11, lineHeight: 17 },
  footer: { textAlign: 'center', fontSize: 9, letterSpacing: 1, fontWeight: '700' },
});
