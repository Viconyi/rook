import { Colors } from '@/constants/Colors';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View, useColorScheme } from 'react-native';
import DateTimePickerModal from 'react-native-modal-datetime-picker';

// Utility functions for calculations
function calculateEDDFromLMP(lmp: string) {
  // Naegele's rule: add 1 year, subtract 3 months, add 7 days
  const date = new Date(lmp);
  if (isNaN(date.getTime())) return '';
  date.setFullYear(date.getFullYear() + 1);
  date.setMonth(date.getMonth() - 3);
  date.setDate(date.getDate() + 7);
  return date.toISOString().slice(0, 10);
}

function calculateGBDFromEDD(edd: string) {
  // Gestation by due date: weeks between today and EDD
  const today = new Date();
  const due = new Date(edd);
  if (isNaN(due.getTime())) return '';
  const diff = due.getTime() - today.getTime();
  const weeks = Math.floor(diff / (1000 * 60 * 60 * 24 * 7));
  return weeks > 0 ? String(weeks) : '';
}

function calculateEDDFromUltrasound(ultrasoundDate: string, usGestationWeeks: number, usGestationDays: number) {
  // EDD = ultrasound date + (280 - (usGestationWeeks*7 + usGestationDays)) days
  const date = new Date(ultrasoundDate);
  if (isNaN(date.getTime())) return '';
  const daysToAdd = 280 - (usGestationWeeks * 7 + usGestationDays);
  date.setDate(date.getDate() + daysToAdd);
  return date.toISOString().slice(0, 10);
}

export default function EddGbdCalculator() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const themeColors = Colors[isDark ? 'dark' : 'light'];

  const [lmp, setLmp] = useState<Date | null>(null);
  const [showLmpPicker, setShowLmpPicker] = useState(false);
  const [edd, setEdd] = useState('');
  const [gbd, setGbd] = useState('');
  const [usDate, setUsDate] = useState<Date | null>(null);
  const [showUsPicker, setShowUsPicker] = useState(false);
  const [usWeeks, setUsWeeks] = useState('');
  const [usDays, setUsDays] = useState('');
  const [eddFromUs, setEddFromUs] = useState('');
  const [gbdFromUs, setGbdFromUs] = useState('');

  function formatDate(date: Date) {
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const yyyy = date.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }

  // Calculate EDD from LMP
  const handleLmpSelect = (date: Date) => {
    setShowLmpPicker(false);
    setLmp(date);
    const iso = date.toISOString().slice(0, 10);
    const calculatedEdd = calculateEDDFromLMP(iso);
    setEdd(calculatedEdd ? formatDate(new Date(calculatedEdd)) : '');
    setGbd(calculatedEdd ? String(calculateGBDFromEDD(calculatedEdd)) : '');
  };

  // Calculate EDD from ultrasound
  const handleUsSelect = (date: Date) => {
    setShowUsPicker(false);
    setUsDate(date);
  };

  const handleUsCalculate = () => {
    if (!usDate) return;
    const iso = usDate.toISOString().slice(0, 10);
    const calculatedEdd = calculateEDDFromUltrasound(iso, parseInt(usWeeks), parseInt(usDays));
    setEddFromUs(calculatedEdd ? formatDate(new Date(calculatedEdd)) : '');
    setGbdFromUs(calculatedEdd ? String(calculateGBDFromEDD(calculatedEdd)) : '');
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.container, { backgroundColor: themeColors.background }]}> 
      <Text style={[styles.header, { color: themeColors.tint }]}>EDD & GBD Calculator</Text>
      <Text style={[styles.label, { color: themeColors.text }]}>LMP (dd-mm-yyyy):</Text>
      <TouchableOpacity
        style={[styles.input, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: isDark ? '#23272e' : '#f7faff', borderColor: themeColors.tint }]}
        onPress={() => setShowLmpPicker(true)}
        activeOpacity={0.8}
      >
        <Text style={{ color: lmp ? themeColors.text : '#888', fontSize: 15 }}>
          {lmp ? formatDate(lmp) : 'Select date'}
        </Text>
        <Text style={{ color: themeColors.tint, fontWeight: 'bold', fontSize: 16 }}>📅</Text>
      </TouchableOpacity>
      <DateTimePickerModal
        isVisible={showLmpPicker}
        mode="date"
        onConfirm={handleLmpSelect}
        onCancel={() => setShowLmpPicker(false)}
        maximumDate={new Date()}
        display="default"
      />
      <Text style={[styles.label, { color: themeColors.text }]}>EDD (from LMP): <Text style={{ fontWeight: 'bold' }}>{edd}</Text></Text>
      <Text style={[styles.label, { color: themeColors.text }]}>Gestation by Due Date (weeks): <Text style={{ fontWeight: 'bold' }}>{gbd}</Text></Text>

      <View style={styles.divider} />
      <Text style={[styles.header, { color: themeColors.tint }]}>Ultrasound-based EDD</Text>
      <Text style={[styles.label, { color: themeColors.text }]}>Ultrasound Date (dd-mm-yyyy):</Text>
      <TouchableOpacity
        style={[styles.input, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: isDark ? '#23272e' : '#f7faff', borderColor: themeColors.tint }]}
        onPress={() => setShowUsPicker(true)}
        activeOpacity={0.8}
      >
        <Text style={{ color: usDate ? themeColors.text : '#888', fontSize: 15 }}>
          {usDate ? formatDate(usDate) : 'Select date'}
        </Text>
        <Text style={{ color: themeColors.tint, fontWeight: 'bold', fontSize: 16 }}>📅</Text>
      </TouchableOpacity>
      <DateTimePickerModal
        isVisible={showUsPicker}
        mode="date"
        onConfirm={handleUsSelect}
        onCancel={() => setShowUsPicker(false)}
        maximumDate={new Date()}
        display="default"
      />
      <Text style={[styles.label, { color: themeColors.text }]}>Gestational Age at Ultrasound:</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <TextInput
          style={[styles.input, { flex: 1, marginTop: 0, marginBottom: 0, backgroundColor: isDark ? '#23272e' : '#f7faff', borderColor: themeColors.tint, color: themeColors.text }]}
          value={usWeeks}
          onChangeText={setUsWeeks}
          placeholder="Weeks"
          keyboardType="numeric"
          placeholderTextColor="#888"
        />
        <Text style={{ color: themeColors.text, marginHorizontal: 2 }}>weeks</Text>
        <TextInput
          style={[styles.input, { flex: 1, marginTop: 0, marginBottom: 0, backgroundColor: isDark ? '#23272e' : '#f7faff', borderColor: themeColors.tint, color: themeColors.text }]}
          value={usDays}
          onChangeText={setUsDays}
          placeholder="Days"
          keyboardType="numeric"
          placeholderTextColor="#888"
        />
        <Text style={{ color: themeColors.text, marginLeft: 2 }}>days</Text>
      </View>
      <TouchableOpacity style={[styles.button, { backgroundColor: themeColors.tint }]} onPress={handleUsCalculate}>
        <Text style={[styles.buttonText, { color: isDark ? themeColors.background : '#fff' }]}>Calculate EDD from Ultrasound</Text>
      </TouchableOpacity>
      <Text style={[styles.label, { color: themeColors.text }]}>EDD (from Ultrasound): <Text style={{ fontWeight: 'bold' }}>{eddFromUs}</Text></Text>
      <Text style={[styles.label, { color: themeColors.text }]}>Gestation by Due Date (weeks, from US): <Text style={{ fontWeight: 'bold' }}>{gbdFromUs}</Text></Text>
    </KeyboardAvoidingView>
  );
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    borderRadius: 16,
    margin: 0,
    minWidth: 0,
    maxWidth: 480,
    alignSelf: 'center',
    alignItems: 'stretch',
    justifyContent: 'flex-start',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 2,
  },
  header: {
    fontSize: 20,
    fontWeight: 'bold',
    marginVertical: 10,
    textAlign: 'center',
  },
  label: {
    fontSize: 15,
    marginTop: 10,
    color: '#222',
    flexWrap: 'wrap',
    maxWidth: '100%',
  },
  input: {
    borderWidth: 1,
    borderColor: '#90caf9',
    borderRadius: 8,
    padding: 10,
    marginTop: 6,
    marginBottom: 2,
    fontSize: 15,
    color: '#222',
    backgroundColor: '#f7faff',
    minWidth: 0,
    flexShrink: 1,
    flexGrow: 1,
    maxWidth: '100%',
  },
  button: {
    backgroundColor: '#1976d2',
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 8,
    shadowColor: '#1976d2',
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 1,
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  divider: {
    height: 1,
    backgroundColor: '#e0e0e0',
    marginVertical: 18,
    width: '100%',
  },
});
