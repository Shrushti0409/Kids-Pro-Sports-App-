import React, { useMemo, useState } from 'react';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

function parseValue(value, mode) {
  if (mode === 'time') {
    const [hour, minute] = String(value || '12:00').split(':').map(Number);
    const date = new Date();
    date.setHours(Number.isFinite(hour) ? hour : 12, Number.isFinite(minute) ? minute : 0, 0, 0);
    return date;
  }
  const date = new Date(`${String(value || '').slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function formatValue(date, mode) {
  if (mode === 'time') {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export default function DateTimeField({
  label,
  value,
  onChange,
  mode = 'date',
  minimumDate,
  maximumDate,
  error = '',
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const selectedDate = useMemo(() => parseValue(value, mode), [value, mode]);
  const display = mode === 'time'
    ? (Platform.OS === 'ios' ? 'spinner' : 'clock')
    : (Platform.OS === 'ios' ? 'inline' : 'calendar');
  const displayValue = mode === 'time'
    ? value || 'Select time'
    : value || 'Select date';

  const handleChange = (event, selected) => {
    setOpen(false);
    if (event.type === 'dismissed' || !selected) return;
    onChange(formatValue(selected, mode));
  };

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => setOpen(true)}
        accessibilityHint={error || undefined}
        style={[styles.field, { backgroundColor: colors.input, borderColor: error ? colors.danger : colors.border }]}
      >
        <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
        <Text style={[styles.value, { color: colors.text }]}>{displayValue}</Text>
        <Text style={[styles.calendar, { color: colors.cyan }]}>{mode === 'time' ? '◷' : '▦'}</Text>
      </Pressable>
      {error ? <Text accessibilityRole="alert" style={[styles.error, { color: colors.dangerText }]}>{error}</Text> : null}
      {open ? (
        <DateTimePicker
          value={selectedDate}
          mode={mode}
          display={display}
          onChange={handleChange}
          minimumDate={minimumDate}
          maximumDate={maximumDate}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    justifyContent: 'center',
  },
  label: { fontSize: 9, fontWeight: '800', letterSpacing: 0.45, textTransform: 'uppercase' },
  value: { fontSize: 12, fontWeight: '700', marginTop: 3 },
  calendar: { position: 'absolute', right: 12, top: 15, fontSize: 18, fontWeight: '900' },
  error: { fontSize: 10, lineHeight: 15, marginTop: 5 },
});
