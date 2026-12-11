import React, { useEffect } from 'react';
import { Stack, router, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NotificationProvider } from '../components/NotificationProvider';
import { ThemeProvider, useTheme } from '../theme/ThemeContext';
import { apiConfig, clearSessionToken, fetchCurrentUser, getSessionToken } from '../services/api';

function AppStack() {
  const { colors, isDark } = useTheme();
  const pathname = usePathname();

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

  useEffect(() => {
    let active = true;
    const verifySavedSession = async () => {
      const token = await getSessionToken();
      if (!active || !token || !apiConfig.isConfigured || apiConfig.mode !== 'web') return;
      try {
        const user = await fetchCurrentUser();
        if (active && !['coach', 'parent'].includes(user?.role)) {
          await clearSessionToken();
          router.replace('/login');
        }
      } catch (error) {
        console.error('Unable to verify the saved academy session.', error);
        if (active && error?.status === 401) {
          router.replace('/login');
        }
      }
    };
    verifySavedSession().catch((error) => {
      if (active) console.error('Unable to restore the saved academy profile.', error);
    });
    return () => { active = false; };
  }, []);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="landing" />
        <Stack.Screen name="enquiry" />
        <Stack.Screen name="login" />
        <Stack.Screen name="forgot-password" />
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
