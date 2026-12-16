import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { colors } = useTheme();
  const [notice, setNotice] = useState(null);
  const nextId = useRef(0);

  const notify = useCallback((message, type = 'info') => {
    const text = String(message || '').trim();
    if (!text) return;
    setNotice((current) => current?.message === text
      ? current
      : { id: ++nextId.current, message: text, type });
  }, []);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => {
      setNotice((current) => current?.id === notice.id ? null : current);
    }, 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  const noticeColor = notice?.type === 'error'
    ? colors.danger
    : notice?.type === 'success'
      ? colors.success
      : colors.cyan;

  return (
    <NotificationContext.Provider value={notify}>
      {children}
      {notice ? (
        <View pointerEvents="box-none" style={styles.overlay}>
          <View accessibilityLiveRegion="polite" style={[styles.notice, { backgroundColor: colors.surface, borderColor: noticeColor }]}>
            <View style={[styles.indicator, { backgroundColor: noticeColor }]} />
            <Text style={[styles.message, { color: colors.text }]}>{notice.message}</Text>
            <Pressable onPress={() => setNotice(null)} accessibilityRole="button" accessibilityLabel="Dismiss notification" style={styles.dismiss}>
              <Text style={{ color: colors.textMuted, fontSize: 17 }}>×</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const notify = useContext(NotificationContext);
  if (!notify) throw new Error('useNotifications must be used within NotificationProvider');
  return notify;
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 10, left: 16, right: 16, zIndex: 100, elevation: 10 },
  notice: { minHeight: 54, borderWidth: 1, borderRadius: 15, paddingVertical: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10, shadowColor: '#000000', shadowOpacity: 0.16, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } },
  indicator: { width: 8, height: 8, borderRadius: 5 },
  message: { flex: 1, fontSize: 12, lineHeight: 17, fontWeight: '700' },
  dismiss: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
