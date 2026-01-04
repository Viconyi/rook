import { useTheme } from '@/context/ThemeContext';
import React from 'react';
import { ScrollView, Text } from 'react-native';

export default function TreatmentOfConvulsionsProtocol() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <ScrollView
      style={{
        flex: 1,
        backgroundColor: isDark ? '#181a20' : '#fff',
      }}
      contentContainerStyle={{ padding: 16 }}
    >
      <Text
        style={{
          fontSize: 20,
          fontWeight: 'bold',
          color: isDark ? '#fff' : '#111',
          marginBottom: 16,
        }}
      >
        Treatment of Convulsions Protocol
      </Text>
      
      <Text
        style={{
          fontSize: 14,
          color: isDark ? '#ccc' : '#333',
          lineHeight: 20,
        }}
      >
        Protocol content for treatment of convulsions will be displayed here.
      </Text>
    </ScrollView>
  );
}
