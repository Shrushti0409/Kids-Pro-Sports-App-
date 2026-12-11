import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';

export function Page({ children, scroll = true, style, contentStyle }) {
  const { colors } = useTheme();
  const Container = scroll ? ScrollView : View;
  return (
    <SafeAreaView edges={['top']} style={[styles.page, { backgroundColor: colors.background }]}>
      <Container
        style={[styles.content, !scroll && { flex: 1 }, style]}
        {...(scroll ? { contentContainerStyle: [styles.scrollContent, contentStyle] } : {})}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </Container>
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
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress}>
      {contents}
    </Pressable>
  );
}

export function ActionButton({ title, onPress, secondary = false, busy = false, style }) {
  const { colors } = useTheme();
  const backgroundColor = secondary ? colors.surfaceRaised : colors.accent;
  const color = secondary ? colors.text : colors.accentText;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={busy}
      style={({ pressed }) => [styles.button, { backgroundColor, opacity: pressed || busy ? 0.78 : 1 }, style]}
    >
      {busy ? <ActivityIndicator color={color} /> : <Text style={[styles.buttonText, { color }]}>{title}</Text>}
    </Pressable>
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
  content: { paddingHorizontal: 20 },
  scrollContent: { paddingTop: 12, paddingBottom: 28, gap: 18 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16 },
  label: { fontSize: 11, fontWeight: '800', letterSpacing: 1.15, textTransform: 'uppercase' },
  heading: { fontSize: 25, fontWeight: '800', letterSpacing: -0.6 },
  button: { minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  buttonText: { fontSize: 14, fontWeight: '800', letterSpacing: 0.15 },
  divider: { height: 1, width: '100%' },
});
