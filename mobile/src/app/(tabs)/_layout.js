import React, { useCallback, useState } from 'react';
import { NativeTabs } from 'expo-router/native-tabs';
import { ActivityIndicator, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTheme } from '../../theme/ThemeContext';
import { fetchCurrentUser, getSessionToken, getSessionUser } from '../../services/api';

export default function TabLayout() {
  const { colors } = useTheme();
  const [role, setRole] = useState(null);
  const [accountLoaded, setAccountLoaded] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    const loadAccount = async () => {
      try {
        const token = await getSessionToken();
        if (!active) return;
        if (!token) {
          router.replace('/landing');
          return;
        }

        const user = await fetchCurrentUser();
        if (!active) return;
        if (!['coach', 'parent'].includes(user?.role)) {
          router.replace('/login');
          return;
        }
        setRole(user?.role || null);
        setAccountLoaded(true);
      } catch (error) {
        if (!active) return;
        if (error?.status === 401) {
          router.replace('/login');
          return;
        }

        console.error('Unable to verify the navigation session.', error);
        try {
          const user = await getSessionUser();
          if (active) {
            setRole(user?.role || null);
            setAccountLoaded(true);
          }
        } catch (profileError) {
          if (active) {
            console.error('Unable to load the saved navigation profile.', profileError);
            setAccountLoaded(true);
          }
        }
      }
    };
    loadAccount().catch((error) => {
      if (active) {
        console.error('Unable to initialize the tab navigation.', error);
        setAccountLoaded(true);
      }
    });
    return () => { active = false; };
  }, []));

  if (!accountLoaded) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}><ActivityIndicator color={colors.accent} /></View>;
  }

  return (
    <NativeTabs
      backgroundColor={colors.tabBar}
      tintColor={colors.accent}
      iconColor={{ default: colors.textMuted, selected: colors.accent }}
      labelStyle={{ fontSize: 9, fontWeight: '700' }}
      labelVisibilityMode="labeled"
    >
      <NativeTabs.Trigger name="batches" hidden={role !== 'coach'} accessibilityLabel="Coach batches">
        <NativeTabs.Trigger.Label>Batches</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'rectangle.3.group', selected: 'rectangle.3.group.fill' }} md="view_module" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="index" hidden={role === 'coach'} accessibilityLabel="Dashboard">
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="students" hidden={role !== 'parent'} accessibilityLabel="Student profiles">
        <NativeTabs.Trigger.Label>Profiles</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} md="groups" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="attendance" hidden={role !== 'parent'} accessibilityLabel="Attendance">
        <NativeTabs.Trigger.Label>Attendance</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="checkmark.circle" md="event_available" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="more" hidden={role === 'coach'} accessibilityLabel="More modules">
        <NativeTabs.Trigger.Label>More</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="ellipsis" md="more_horiz" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
