import React, { useEffect, useRef } from 'react';
import { Stack, router, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NotificationProvider } from '../components/NotificationProvider';
import { ThemeProvider, useTheme } from '../theme/ThemeContext';
import { getSessionToken } from '../services/api';

function AppStack() {
  const { colors, isDark } = useTheme();
  const pathname = usePathname();
  const handledNotification = useRef('');

  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    const openNotification = (response) => {
      const identifier = response.notification.request.identifier;
      if (identifier && handledNotification.current === identifier) return;
      handledNotification.current = identifier || '';
      const context = response.notification.request.content.data?.context || {};
      if (context.feedback_id) router.push({ pathname: '/module/[slug]', params: { slug: 'feedback', feedbackId: String(context.feedback_id) } });
      else if (context.tournament_id) router.push({ pathname: '/module/[slug]', params: { slug: 'tournaments', tournamentId: String(context.tournament_id) } });
      else router.push('/module/notifications');
      Notifications.clearLastNotificationResponseAsync().catch((error) => console.error('Unable to clear the handled notification response.', error));
    };
    const subscription = Notifications.addNotificationResponseReceivedListener(openNotification);
    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) openNotification(response);
    }).catch((error) => console.error('Unable to open the notification destination.', error));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    let active = true;
    getSessionToken().then((token) => {
      if (active && !token && !['/landing', '/login', '/forgot-password', '/enquiry'].includes(pathname)) {
        router.replace('/landing');
      }
    }).catch((error) => {
      if (active) console.error('Unable to restore the saved staff session.', error);
    });
    return () => { active = false; };
  }, [pathname]);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="landing" />
        <Stack.Screen name="enquiry" />
        <Stack.Screen name="login" />
        <Stack.Screen name="forgot-password" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="module/[slug]" />
        <Stack.Screen name="student/[id]" />
        <Stack.Screen name="coach/attendance" />
        <Stack.Screen name="coach/modules" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <NotificationProvider>
          <AppStack />
        </NotificationProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
