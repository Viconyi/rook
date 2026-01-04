import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

type ProfileRowProps = { label: string; value: string; isDark: boolean; icon: string };
export default function ProfileRow({ label, value, isDark, icon }: ProfileRowProps) {
  return (
    <View style={styles.row}>
      <Ionicons name={icon as any} size={20} color={isDark ? '#2196F3' : '#1976d2'} style={{ marginRight: 10 }} />
      <Text style={[styles.label, { color: isDark ? '#90caf9' : '#1976d2' }]}>{label}:</Text>
      <Text style={[styles.value, { color: isDark ? '#fff' : '#222' }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  label: {
    fontWeight: 'bold',
    fontSize: 16,
    marginRight: 8,
    minWidth: 90,
  },
  value: {
    fontSize: 16,
    flex: 1,
    flexWrap: 'wrap',
  },
});
