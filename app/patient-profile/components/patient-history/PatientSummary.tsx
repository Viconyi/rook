import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

type Props = {
  patientData?: any;
  isDark?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
};

export default function PatientSummary({ patientData, isDark = false, onEdit, onDelete }: Props) {
  const hasSummary = patientData?.summary && patientData.summary.trim() !== '';
  
  if (!hasSummary) {
    return (
      <View style={[styles.container, { backgroundColor: isDark ? '#23272e' : '#fff' }]}>
        <View style={styles.contentWrapper}>
          <View style={styles.textContent}>
            <Text style={[styles.placeholderText, { color: isDark ? '#666' : '#ccc' }]}>Add Patient Summary Here</Text>
          </View>
        </View>
        {(onEdit || onDelete) && (
          <View style={styles.controls}>
            {onEdit && (
              <TouchableOpacity onPress={onEdit} style={styles.iconButton}>
                <Ionicons name="create-outline" size={24} color={isDark ? '#666' : '#ccc'} />
              </TouchableOpacity>
            )}
            {onDelete && (
              <TouchableOpacity onPress={onDelete} style={styles.iconButton}>
                <Ionicons name="trash-outline" size={24} color="#e53935" />
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: isDark ? '#23272e' : '#fff' }]}>
      <View style={styles.contentWrapper}>
        <View style={styles.textContent}>
          <Text style={[styles.summaryTitle, { color: isDark ? '#90caf9' : '#1976d2' }]}>Summary</Text>
          <Text style={[styles.summaryText, { color: isDark ? '#fff' : '#111' }]}>{patientData.summary}</Text>
        </View>
      </View>
      {(onEdit || onDelete) && (
        <View style={styles.controls}>
          {onEdit && (
            <TouchableOpacity onPress={onEdit} style={styles.iconButton}>
              <Ionicons name="create-outline" size={24} color={isDark ? '#90caf9' : '#1976d2'} />
            </TouchableOpacity>
          )}
          {onDelete && (
            <TouchableOpacity onPress={onDelete} style={styles.iconButton}>
              <Ionicons name="trash-outline" size={24} color="#e53935" />
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignSelf: 'stretch',
    position: 'relative',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  contentWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  textContent: {
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
    paddingRight: 76,
  },
  controls: {
    position: 'absolute',
    top: 6,
    right: 10,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  iconButton: {
    padding: 8,
  },
  summaryTitle: {
    fontWeight: 'bold',
    fontSize: 16,
    marginBottom: 6,
  },
  summaryText: {
    fontSize: 15,
    lineHeight: 20,
    flexShrink: 1,
  },
  placeholderText: {
    fontSize: 15,
    fontStyle: 'italic',
  },
});
