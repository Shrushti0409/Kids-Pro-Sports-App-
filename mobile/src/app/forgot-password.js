import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput } from 'react-native';
import { router } from 'expo-router';
import { ActionButton, Card, Heading, Label, Page } from '../components/UI';
import { useTheme } from '../theme/ThemeContext';
import { apiConfig, requestPasswordReset } from '../services/api';

export default function ForgotPasswordScreen() {
  const { colors } = useTheme();
  const [identifier, setIdentifier] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError('');
    setMessage('');
    if (!identifier.trim()) return setError('Enter the email or mobile number on your account.');
    if (!apiConfig.isConfigured) return setError(apiConfig.configurationError || 'Academy server is not configured yet.');
    setBusy(true);
    try {
      await requestPasswordReset(identifier.trim());
      setMessage('If the account exists, password reset instructions will be sent.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page style={styles.page}>
      <Pressable onPress={() => router.back()} style={styles.back}><Text style={{ color: colors.cyan, fontWeight: '800' }}>‹  BACK TO SIGN IN</Text></Pressable>
      <Label color={colors.accent}>ACCOUNT RECOVERY</Label>
      <Heading>Reset your password</Heading>
      <Text style={[styles.subtitle, { color: colors.textMuted }]}>Enter the email or mobile number associated with your academy account.</Text>
      <Card style={styles.form}>
        <Label>EMAIL OR MOBILE NUMBER</Label>
        <TextInput accessibilityLabel="Email or mobile number" value={identifier} onChangeText={setIdentifier} keyboardType="email-address" autoCapitalize="none" placeholder="name@academy.com" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, backgroundColor: colors.input, borderColor: colors.border }]} />
        {error ? <Text accessibilityRole="alert" style={{ color: colors.dangerText, fontSize: 11 }}>{error}</Text> : null}
        {message ? <Text style={{ color: colors.successText, fontSize: 11, lineHeight: 16 }}>{message}</Text> : null}
        <ActionButton title="SEND RESET INSTRUCTIONS" onPress={submit} busy={busy} />
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: 10, gap: 15 },
  back: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  subtitle: { fontSize: 13, lineHeight: 19, marginTop: -8 },
  form: { gap: 10 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 13, paddingHorizontal: 13, fontSize: 13 },
});
