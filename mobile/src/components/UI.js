import React from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';

export function Page({ children, scroll = true, style, contentStyle }) {
  const { colors } = useTheme();
  const Container = scroll ? ScrollView : View;
  return (
    <SafeAreaView edges={['top']} style={[styles.page, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
        style={styles.keyboardAvoider}
      >
        <Container
          style={[styles.content, !scroll && { flex: 1 }, style]}
          {...(scroll ? { contentContainerStyle: [styles.scrollContent, contentStyle] } : {})}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          {children}
        </Container>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Label({ children, color, style }) {
  const { colors } = useTheme();
  return <Text style={[styles.label, { color: color || colors.textMuted }, style]}>{children}</Text>;
}

export function Heading({ children, style }) {
  const { colors } = useTheme();
  return <Text style={[styles.heading, { color: colors.text }, style]}>{children}</Text>;
}

export function Card({ children, style, onPress, accessibilityLabel }) {
  const { colors } = useTheme();
  const contents = <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, style]}>{children}</View>;
  if (!onPress) return contents;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.82 : 1 })}
    >
      {contents}
    </Pressable>
  );
}

export function ActionButton({ title, onPress, secondary = false, busy = false, style, accessibilityLabel }) {
  const { colors } = useTheme();
  const backgroundColor = secondary ? colors.surfaceRaised : colors.accent;
  const color = secondary ? colors.text : colors.accentText;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityState={{ busy, disabled: busy }}
      onPress={onPress}
      disabled={busy}
      style={({ pressed }) => [styles.button, { backgroundColor, opacity: pressed || busy ? 0.78 : 1 }, style]}
    >
      {busy ? <ActivityIndicator color={color} /> : <Text style={[styles.buttonText, { color }]}>{title}</Text>}
    </Pressable>
  );
}

export function ScreenHeader({ eyebrow, title, subtitle, action }) {
  const { colors } = useTheme();
  return (
    <View style={styles.screenHeader}>
      <View style={styles.screenHeaderCopy}>
        <Label color={colors.accent}>{eyebrow}</Label>
        <Heading style={styles.screenHeading}>{title}</Heading>
        {subtitle ? <Text style={[styles.screenSubtitle, { color: colors.textMuted }]}>{subtitle}</Text> : null}
      </View>
      {action}
    </View>
  );
}

export function SectionHeader({ eyebrow, title, action }) {
  const { colors } = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionHeaderCopy}>
        {eyebrow ? <Label color={colors.accent}>{eyebrow}</Label> : null}
        {title ? <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text> : null}
      </View>
      {action}
    </View>
  );
}

export function StatCard({ label, value, note, accent }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={[styles.statAccent, { backgroundColor: accent || colors.accent }]} />
      <Text style={[styles.statValue, { color: colors.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.textMuted }]}>{label}</Text>
      {note ? <Text style={[styles.statNote, { color: colors.textMuted }]}>{note}</Text> : null}
    </View>
  );
}

export function AttendanceRing({ value, size = 96 }) {
  const { colors } = useTheme();
  const parsedValue = value == null || String(value).trim() === '' ? NaN : Number(value);
  const available = Number.isFinite(parsedValue);
  const percentage = available ? Math.max(0, Math.min(100, parsedValue)) : null;
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={colors.border}
          strokeWidth={strokeWidth}
        />
        {available ? (
          <Circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={colors.highlight}
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - percentage / 100)}
            strokeLinecap="round"
            transform={`rotate(-90 ${center} ${center})`}
          />
        ) : null}
      </Svg>
      <View style={{ position: 'absolute', alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: colors.text, fontSize: 20, fontWeight: '900' }}>
          {percentage == null ? '—' : `${Math.round(percentage)}%`}
        </Text>
        <Text style={{ color: colors.textMuted, fontSize: 8, fontWeight: '800', letterSpacing: 0.5 }}>
          ATTENDANCE
        </Text>
      </View>
    </View>
  );
}

export function EmptyState({ title, description, action }) {
  const { colors } = useTheme();
  return (
    <Card style={styles.emptyState}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceRaised }]}>
        <Text style={[styles.emptyIconText, { color: colors.cyan }]}>◉</Text>
      </View>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>{title}</Text>
      {description ? <Text style={[styles.emptyDescription, { color: colors.textMuted }]}>{description}</Text> : null}
      {action}
    </Card>
  );
}

export function StatusPill({ label, tone = 'cyan' }) {
  const { colors } = useTheme();
  const color = colors[tone] || colors.cyan;
  const textColor = colors[`${tone}Text`] || color;
  return (
    <View style={[styles.statusPill, { backgroundColor: `${color}18`, borderColor: `${color}55` }]}>
      <View style={[styles.statusDot, { backgroundColor: color }]} />
      <Text style={[styles.statusText, { color: textColor }]}>{label}</Text>
    </View>
  );
}

export function Symbol({ children, color, size = 18, style }) {
  const { colors } = useTheme();
  return <Text style={[{ color: color || colors.text, fontSize: size, fontWeight: '700' }, style]}>{children}</Text>;
}

export function Divider({ style }) {
  const { colors } = useTheme();
  return <View style={[styles.divider, { backgroundColor: colors.border }, style]} />;
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  keyboardAvoider: { flex: 1 },
  content: { paddingHorizontal: 16 },
  scrollContent: { paddingTop: 16, paddingBottom: 36, gap: 16 },
  card: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    shadowColor: '#092653',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.045,
    shadowRadius: 12,
    elevation: 2,
  },
  label: { fontSize: 10, lineHeight: 16, fontWeight: '800', letterSpacing: 0.9, textTransform: 'uppercase' },
  heading: { fontSize: 30, lineHeight: 36, fontWeight: '900', letterSpacing: -0.8 },
  button: {
    minHeight: 50,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    shadowColor: '#092653',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  buttonText: { fontSize: 13, fontWeight: '800', letterSpacing: 0.35 },
  divider: { height: 1, width: '100%' },
  screenHeader: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginBottom: 2 },
  screenHeaderCopy: { flex: 1, gap: 6 },
  screenHeading: { fontSize: 30 },
  screenSubtitle: { fontSize: 13, lineHeight: 19 },
  sectionHeader: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  sectionHeaderCopy: { flex: 1, gap: 4 },
  sectionTitle: { fontSize: 18, lineHeight: 24, fontWeight: '800', letterSpacing: -0.2 },
  statCard: { flexGrow: 1, flexBasis: '45%', maxWidth: '48%', minWidth: 128, minHeight: 106, borderWidth: 1, borderRadius: 18, padding: 13 },
  statAccent: { width: 8, height: 8, borderRadius: 4, marginBottom: 8 },
  statValue: { fontSize: 25, lineHeight: 30, fontWeight: '800', letterSpacing: -0.5 },
  statLabel: { fontSize: 10, lineHeight: 14, fontWeight: '800', letterSpacing: 0.45, marginTop: 5 },
  statNote: { fontSize: 10, lineHeight: 15, marginTop: 4 },
  emptyState: { alignItems: 'center', gap: 8, paddingVertical: 24 },
  emptyIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  emptyIconText: { fontSize: 22, fontWeight: '900' },
  emptyTitle: { fontSize: 15, lineHeight: 20, fontWeight: '900', textAlign: 'center' },
  emptyDescription: { maxWidth: 285, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', borderWidth: 1, borderRadius: 100, paddingHorizontal: 10, paddingVertical: 6 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 10, lineHeight: 14, fontWeight: '800', letterSpacing: 0.35, textTransform: 'uppercase' },
});
