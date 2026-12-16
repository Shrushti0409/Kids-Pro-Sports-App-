module.exports = ({ config }) => {
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID || config.extra?.eas?.projectId;

  return {
    ...config,
    plugins: [
      ...(config.plugins || []),
      '@react-native-community/datetimepicker',
      'expo-sharing',
    ],
    extra: {
      ...config.extra,
      ...(projectId ? { eas: { ...config.extra?.eas, projectId } } : {}),
    },
  };
};
