import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { ActionButton, Card, Heading, Label, Page } from '../components/UI';
import { useNotifications } from '../components/NotificationProvider';
import { apiConfig, fetchPublicOptions, submitPublicEnquiry } from '../services/api';
import { useTheme } from '../theme/ThemeContext';
import { getLocalDateString } from '../utils/dateFormat';

export default function EnquiryScreen() {
  const { colors } = useTheme();
  const notify = useNotifications();
  const [options, setOptions] = useState({ sports: [], branches: [] });
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState('');
  const [studentName, setStudentName] = useState('');
  const [parentName, setParentName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [sportId, setSportId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchPublicOptions()
      .then((result) => {
        if (active) setOptions(result);
      })
      .catch((requestError) => {
        if (active) setOptionsError(requestError.message);
      })
      .finally(() => {
        if (active) setOptionsLoading(false);
      });
    return () => { active = false; };
  }, []);

  const submit = async () => {
    setError('');
    if (!studentName.trim() || !parentName.trim() || !contactNumber.trim()) {
      setError('Enter the student name, parent or guardian name, and a contact number.');
      return;
    }
    if (!apiConfig.isConfigured) {
      setError(apiConfig.configurationError || 'The academy API is not configured in this environment.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await submitPublicEnquiry({
        student_name: studentName.trim(),
        parent_name: parentName.trim(),
        contact_number: contactNumber.trim(),
        email: email.trim() || null,
        sport_id: sportId ? Number(sportId) : null,
        branch_id: branchId ? Number(branchId) : null,
        enquiry_date: getLocalDateString(),
        notes: notes.trim() || null,
      });
      notify(response?.message || 'Your enquiry was sent to the academy.', 'success');
      setStudentName('');
      setParentName('');
      setContactNumber('');
      setEmail('');
      setNotes('');
      setSportId('');
      setBranchId('');
    } catch (requestError) {
      notify(requestError.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Page>
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back to academy" style={styles.back}>
        <Text style={{ color: colors.cyan, fontWeight: '800' }}>‹  BACK TO ACADEMY</Text>
      </Pressable>
      <Label color={colors.accent}>TAKE THE FIRST STEP</Label>
      <Heading>Talk to our team.</Heading>
      <Text style={[styles.description, { color: colors.textMuted }]}>
        Send an enquiry and the academy team will follow up. This submits an enquiry through the website; it does not create a student account or registration.
      </Text>

      <Card style={styles.form}>
        <Label>STUDENT NAME *</Label>
        <TextInput value={studentName} onChangeText={setStudentName} maxLength={255} autoCapitalize="words" placeholder="Student's full name" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, backgroundColor: colors.input, borderColor: colors.border }]} accessibilityLabel="Student name" />
        <Label>PARENT OR GUARDIAN NAME *</Label>
        <TextInput value={parentName} onChangeText={setParentName} maxLength={255} autoCapitalize="words" placeholder="Parent or guardian's full name" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, backgroundColor: colors.input, borderColor: colors.border }]} accessibilityLabel="Parent or guardian name" />
        <Label>CONTACT NUMBER *</Label>
        <TextInput value={contactNumber} onChangeText={setContactNumber} maxLength={32} keyboardType="phone-pad" placeholder="Phone number" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, backgroundColor: colors.input, borderColor: colors.border }]} accessibilityLabel="Contact number" />
        <Label>EMAIL (OPTIONAL)</Label>
        <TextInput value={email} onChangeText={setEmail} maxLength={255} autoCapitalize="none" keyboardType="email-address" placeholder="name@example.com" placeholderTextColor={colors.textMuted} style={[styles.input, { color: colors.text, backgroundColor: colors.input, borderColor: colors.border }]} accessibilityLabel="Email address" />

        <Label>SPORT OF INTEREST</Label>
        {optionsLoading ? <ActivityIndicator color={colors.accent} /> : (
          <View style={styles.choices}>
            <Choice label="No preference" selected={!sportId} onPress={() => setSportId('')} />
            {options.sports.map((sport) => (
              <Choice key={sport.id} label={sport.name} selected={sportId === String(sport.id)} onPress={() => setSportId(String(sport.id))} />
            ))}
          </View>
        )}

        <Label>PREFERRED LOCATION</Label>
        {optionsLoading ? <ActivityIndicator color={colors.accent} /> : (
          <View style={styles.choices}>
            <Choice label="No preference" selected={!branchId} onPress={() => setBranchId('')} />
            {options.branches.map((branch) => (
              <Choice key={branch.id} label={branch.name} selected={branchId === String(branch.id)} onPress={() => setBranchId(String(branch.id))} />
            ))}
          </View>
        )}

        {optionsError ? <Text style={[styles.message, { color: colors.warningText }]}>{`Options could not be loaded: ${optionsError}`}</Text> : null}
        <Label>ANYTHING ELSE WE SHOULD KNOW?</Label>
        <TextInput value={notes} onChangeText={setNotes} maxLength={5000} multiline textAlignVertical="top" placeholder="Share a question or preferred time to contact you" placeholderTextColor={colors.textMuted} style={[styles.notes, { color: colors.text, backgroundColor: colors.input, borderColor: colors.border }]} accessibilityLabel="Additional enquiry details" />
        {error ? <Text accessibilityRole="alert" style={[styles.message, { color: colors.dangerText }]}>{error}</Text> : null}
        <ActionButton title="SEND ENQUIRY" onPress={submit} busy={submitting} />
      </Card>
    </Page>
  );
}

function Choice({ label, selected, onPress }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.choice, { backgroundColor: selected ? colors.surfaceRaised : colors.surface, borderColor: selected ? colors.accent : colors.border }]}
    >
      <Text style={{ color: selected ? colors.accent : colors.textMuted, fontSize: 10, fontWeight: '800' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  description: { fontSize: 12, lineHeight: 19, marginTop: -8 },
  form: { gap: 9 },
  input: { minHeight: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontSize: 12, marginBottom: 4 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 5 },
  choice: { borderWidth: 1, borderRadius: 100, minHeight: 44, paddingHorizontal: 11, paddingVertical: 9, justifyContent: 'center' },
  notes: { minHeight: 96, borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 12, marginBottom: 4 },
  message: { fontSize: 11, lineHeight: 16 },
});
