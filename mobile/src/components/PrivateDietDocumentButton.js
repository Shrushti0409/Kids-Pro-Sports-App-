import React, { useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, Text, View } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { useTheme } from '../theme/ThemeContext';
import { downloadPrivateDietDocument } from '../services/api';

export default function PrivateDietDocumentButton({ planId, revisionId = null }) {
  const { colors } = useTheme();
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');

  const openDocument = async () => {
    setOpening(true);
    setError('');
    try {
      if (Platform.OS !== 'android') {
        throw new Error('Private diet documents can currently be opened on Android only.');
      }
      const localUri = await downloadPrivateDietDocument(planId, revisionId);
      const contentUri = await FileSystem.getContentUriAsync(localUri);
      await Linking.openURL(contentUri);
    } catch (requestError) {
      setError(requestError.message || 'Could not open this private document.');
    } finally {
      setOpening(false);
    }
  };

  return (
    <View style={{ gap: 6 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={revisionId ? 'Open private diet document revision' : 'Open private diet document'}
        accessibilityState={{ busy: opening, disabled: opening }}
        disabled={opening}
        onPress={openDocument}
        style={{
          minHeight: 42,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 8,
          borderRadius: 12,
          paddingHorizontal: 12,
          backgroundColor: colors.surfaceRaised,
          opacity: opening ? 0.65 : 1,
        }}
      >
        {opening ? <ActivityIndicator color={colors.cyan} size="small" /> : null}
        <Text style={{ color: colors.cyan, fontSize: 11, fontWeight: '900' }}>
          {opening ? 'OPENING PRIVATE FILE…' : 'OPEN PRIVATE ATTACHMENT'}
        </Text>
      </Pressable>
      {error ? <Text accessibilityRole="alert" style={{ color: colors.dangerText, fontSize: 11 }}>{error}</Text> : null}
    </View>
  );
}
