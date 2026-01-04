import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { generateComprehensiveHistoryPDF } from '../../../../utils/comprehensiveHistoryPDF';

interface Props {
  patientData?: any;
  isDark?: boolean;
  onSave?: (history: any) => void;
  onClose?: () => void;
}

const ComprehensiveHistory: React.FC<Props> = ({ patientData, isDark = false, onSave, onClose }) => {
  const [historyExists, setHistoryExists] = useState(!!patientData?.comprehensiveHistory);
  const [editMode, setEditMode] = useState(!historyExists);

  const age = patientData?.age ? parseInt(String(patientData.age)) : 0;
  const sex = patientData?.sex || '';

  const [form, setForm] = useState<any>(
    patientData?.comprehensiveHistory || {
      // BIODATA
      Name: patientData?.name || '',
      Age: patientData?.age || '',
      Sex: patientData?.sex || '',
      Residence: '',
      Religion: '',
      MaritalStatus: '',
      Informant: '',
      DateOfAdmission: patientData?.dateAdmitted || '',
      LMP: '',
      GBD: '',
      EDD: '',
      
      // A. Identifying Information
      Occupation: '',
      Address: '',
      Contact: '',
      DateOfPresentation: '',
      
      // B. Chief Complaint (CC)
      CC: '',
      CCDuration: '',
      
      // C. History of Present Illness (HPI)
      HPIOnset: '',
      HPIDuration: '',
      HPISeverity: '',
      HPIAssociatedSymptoms: '',
      HPIAggravatingFactors: '',
      HPIRelievingFactors: '',
      HPIPreviousTreatments: '',
      HPIContext: '',
      
      // D. Review of Systems (ROS)
      ROS: {
        General: '',
        Skin: '',
        HeadNeck: '',
        Cardiovascular: '',
        Respiratory: '',
        GI: '',
        GU: '',
        Musculoskeletal: '',
        Neurological: '',
        Psychiatric: '',
      },
      
      // E. Past Medical History (PMH)
      PMH: '',
      Hospitalizations: '',
      Surgeries: '',
      Allergies: '',
      Medications: '',
      
      // F. Family History
      FamilyHx: '',
      HereditaryConditions: '',
      
      // G. Personal / Socioeconomic History
      Lifestyle: '',
      DietExercise: '',
      Exposures: '',
      HousingConditions: '',
      TravelHistory: '',
      
      // H. Paediatric Sections (Age ≤5)
      PaediatricBirth: {
        Antenatal: '',
        Natal: '',
        Postnatal: '',
      },
      Developmental: '',
      Immunization: '',
      Feeding: '',
      
      // I. Obstetric & Gynaecologic History (Female, Age ≥15)
      MenstrualHistory: '',
      ObstetricHistory: '',
      Contraception: '',
      MenopauseStatus: '',
      
      // J. Functional Status
      ADL: '',
      SchoolWork: '',
      SocialInteractions: '',
      
      // K. Physical Examination
      PhysicalExam: {
        General: '',
        HeadToToe: '',
        SystemBased: '',
      },
      
      // L. Summary / Impression
      Summary: '',
      DifferentialDiagnosis: '',
      
      // M. Investigations
      Investigations: {
        Labs: '',
        Imaging: '',
        SpecialTests: '',
      },
      
      // N. Plan
      Plan: {
        Immediate: '',
        Definitive: '',
      },
    }
  );

  // Sync form when patientData changes
  React.useEffect(() => {
    if (patientData?.comprehensiveHistory) {
      setForm(patientData.comprehensiveHistory);
      setHistoryExists(true);
      setEditMode(false);
    }
  }, [patientData?.id]); // Re-sync when patient changes

  // Calculate GBD and EDD from LMP
  const calculateGBDAndEDD = (lmpDate: string) => {
    if (!lmpDate) return { GBD: '', EDD: '' };
    try {
      const lmp = new Date(lmpDate);
      const today = new Date();
      const diffMs = today.getTime() - lmp.getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const weeks = Math.floor(diffDays / 7);
      const days = diffDays % 7;
      const GBD = `${weeks}w ${days}d`;
      
      const edd = new Date(lmp);
      edd.setDate(edd.getDate() + 280);
      const eddStr = edd.toISOString().split('T')[0];
      
      return { GBD, EDD: eddStr };
    } catch (e) {
      return { GBD: '', EDD: '' };
    }
  };

  const handleOpen = () => {
    // If history exists, start in view mode; if not, start in edit mode
    setEditMode(!historyExists);
  };

  const handleSave = async () => {
    setHistoryExists(true);
    setEditMode(false);
    if (onSave) {
      onSave(form);
    }
    if (onClose) {
      onClose();
    }
  };

  const handleDelete = () => {
    setForm({});
    setHistoryExists(false);
    setEditMode(true);
    if (onSave) {
      onSave(null);
    }
    if (onClose) {
      onClose();
    }
  };

  const handleExportPDF = async () => {
    try {
      const patientName = (String(form?.Name ?? patientData?.name ?? '').trim() || 'Patient');
      const historyForPdf = {
        biodata_name: String(form?.Name ?? patientData?.name ?? '').trim(),
        biodata_age: form?.Age ? String(form.Age) : (patientData?.age ? String(patientData.age) : ''),
        biodata_sex: form?.Sex || patientData?.sex || '',
        biodata_residence: form?.Residence || '',
        biodata_religion: form?.Religion || '',
        biodata_admission: form?.DateOfAdmission || patientData?.dateAdmitted || '',
        biodata_informant: form?.Informant || '',
        biodata_ipnumber: patientData?.ipNumber || patientData?.ipnumber || '',
        biodata_lmp: form?.LMP || '',
        biodata_gbd: form?.GBD || '',
        biodata_edd: form?.EDD || '',
        chief_complaints: form?.CC || '',
        hpi:
          form?.HPI ||
          [
            form?.HPIOnset && `Onset: ${form.HPIOnset}`,
            form?.HPIDuration && `Duration: ${form.HPIDuration}`,
            form?.HPISeverity && `Severity: ${form.HPISeverity}`,
            form?.HPIAssociatedSymptoms && `Associated symptoms: ${form.HPIAssociatedSymptoms}`,
            form?.HPIAggravatingFactors && `Aggravating factors: ${form.HPIAggravatingFactors}`,
            form?.HPIRelievingFactors && `Relieving factors: ${form.HPIRelievingFactors}`,
            form?.HPIPreviousTreatments && `Previous treatments: ${form.HPIPreviousTreatments}`,
            form?.HPIContext && `Context: ${form.HPIContext}`,
          ]
            .filter(Boolean)
            .join('\n'),
        ros:
          form?.ROS && typeof form.ROS === 'object'
            ? Object.entries(form.ROS)
                .map(([k, v]) => (v ? `${k}: ${String(v)}` : ''))
                .filter(Boolean)
                .join('\n')
            : '',
        past_med_surg: [
          form?.PMH && `PMH:\n${form.PMH}`,
          form?.Hospitalizations && `Hospitalizations:\n${form.Hospitalizations}`,
          form?.Surgeries && `Surgeries:\n${form.Surgeries}`,
          form?.Allergies && `Allergies:\n${form.Allergies}`,
          form?.Medications && `Medications:\n${form.Medications}`,
        ]
          .filter(Boolean)
          .join('\n\n'),
        family_socio: [
          form?.FamilyHx && `Family history:\n${form.FamilyHx}`,
          form?.HereditaryConditions && `Hereditary conditions:\n${form.HereditaryConditions}`,
        ]
          .filter(Boolean)
          .join('\n\n'),
        personal_socio: [
          form?.Lifestyle && `Lifestyle:\n${form.Lifestyle}`,
          form?.DietExercise && `Diet/Exercise:\n${form.DietExercise}`,
          form?.Exposures && `Exposures:\n${form.Exposures}`,
          form?.HousingConditions && `Housing conditions:\n${form.HousingConditions}`,
          form?.TravelHistory && `Travel history:\n${form.TravelHistory}`,
        ]
          .filter(Boolean)
          .join('\n\n'),
        birth_hx:
          form?.PaediatricBirth && typeof form.PaediatricBirth === 'object'
            ? [
                form.PaediatricBirth.Antenatal && `Antenatal: ${form.PaediatricBirth.Antenatal}`,
                form.PaediatricBirth.Natal && `Natal: ${form.PaediatricBirth.Natal}`,
                form.PaediatricBirth.Postnatal && `Postnatal: ${form.PaediatricBirth.Postnatal}`,
              ]
                .filter(Boolean)
                .join('\n')
            : '',
        dev_hx: form?.Developmental || '',
        immun_hx: form?.Immunization || '',
        feed_hx: form?.Feeding || '',
        obs_hx: form?.ObstetricHistory || '',
        gyn_hx: form?.MenstrualHistory || '',
        gen_exam: form?.PhysicalExam?.General || '',
        phys_exam: [form?.PhysicalExam?.HeadToToe, form?.PhysicalExam?.SystemBased].filter(Boolean).join('\n\n'),
        exec_summary: form?.Summary || '',
        diff_diag: form?.DifferentialDiagnosis || '',
        investigations:
          form?.Investigations && typeof form.Investigations === 'object'
            ? [
                form.Investigations.Labs && `Labs:\n${form.Investigations.Labs}`,
                form.Investigations.Imaging && `Imaging:\n${form.Investigations.Imaging}`,
                form.Investigations.SpecialTests && `Special tests:\n${form.Investigations.SpecialTests}`,
              ]
                .filter(Boolean)
                .join('\n\n')
            : '',
        plan:
          form?.Plan && typeof form.Plan === 'object'
            ? [
                form.Plan.Immediate && `Immediate:\n${form.Plan.Immediate}`,
                form.Plan.Definitive && `Definitive:\n${form.Plan.Definitive}`,
              ]
                .filter(Boolean)
                .join('\n\n')
            : '',
      };

      await generateComprehensiveHistoryPDF(historyForPdf, patientName);
      Alert.alert('Success', 'Comprehensive history exported to PDF');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to export PDF');
    }
  };

  const updateField = (path: string, value: string) => {
    const keys = path.split('.');
    let obj = { ...form };
    let temp = obj;
    keys.forEach((key, index) => {
      if (index === keys.length - 1) {
        temp[key] = value;
      } else {
        temp[key] = { ...temp[key] };
        temp = temp[key];
      }
    });
    setForm(obj);
  };

  const showPaediatric = age <= 5;
  const showHeadToToe = age < 0.5;
  const showObsGynae = sex === 'female' && age >= 15;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView style={{ flex: 1, paddingHorizontal: 16 }}>
        {editMode ? (
          // EDIT MODE - render all form fields
          <EditMode form={form} patientData={patientData} isDark={isDark} updateField={updateField} showPaediatric={showPaediatric} showHeadToToe={showHeadToToe} showObsGynae={showObsGynae} onSave={handleSave} calculateGBDAndEDD={calculateGBDAndEDD} />
        ) : (
          // VIEW MODE
          <>
            {/* BIODATA Section */}
            {(form.Name || form.Age || form.Sex || form.Residence || form.Religion || form.MaritalStatus || form.Informant) && (
              <>
                <Text style={[styles.displayLabel, { fontSize: 16, fontWeight: 'bold', color: isDark ? '#90caf9' : '#1976d2', marginTop: 16 }]}>BIODATA</Text>
                {form.Name && <><Text style={[styles.displayLabel, { color: isDark ? '#90caf9' : '#1976d2' }]}>Name:</Text><Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.Name}</Text></>}
                {form.Age && <><Text style={[styles.displayLabel, { color: isDark ? '#90caf9' : '#1976d2' }]}>Age:</Text><Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.Age}</Text></>}
                {form.Sex && <><Text style={[styles.displayLabel, { color: isDark ? '#90caf9' : '#1976d2' }]}>Sex:</Text><Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.Sex}</Text></>}
                {form.Residence && <><Text style={[styles.displayLabel, { color: isDark ? '#90caf9' : '#1976d2' }]}>Residence:</Text><Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.Residence}</Text></>}
                {form.Religion && <><Text style={[styles.displayLabel, { color: isDark ? '#90caf9' : '#1976d2' }]}>Religion:</Text><Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.Religion}</Text></>}
                {form.MaritalStatus && <><Text style={[styles.displayLabel, { color: isDark ? '#90caf9' : '#1976d2' }]}>Marital Status:</Text><Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.MaritalStatus}</Text></>}
                {form.Informant && <><Text style={[styles.displayLabel, { color: isDark ? '#90caf9' : '#1976d2' }]}>Informant:</Text><Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.Informant}</Text></>}
                {(form.DateOfAdmission || patientData?.dateAdmitted) && <><Text style={[styles.displayLabel, { color: isDark ? '#90caf9' : '#1976d2' }]}>Date of Admission:</Text><Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.DateOfAdmission || patientData?.dateAdmitted}</Text></>}
                {form.LMP && <><Text style={[styles.displayLabel, { color: isDark ? '#90caf9' : '#1976d2' }]}>LMP:</Text><Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.LMP}</Text></>}
                {form.GBD && <><Text style={[styles.displayLabel, { color: isDark ? '#90caf9' : '#1976d2' }]}>GBD:</Text><Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.GBD}</Text></>}
                {form.EDD && <><Text style={[styles.displayLabel, { color: isDark ? '#90caf9' : '#1976d2' }]}>EDD:</Text><Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.EDD}</Text></>}
              </>
            )}

            {form.CC && (
              <>
                <Text style={[styles.displayLabel, { fontSize: 14, fontWeight: 'bold', color: isDark ? '#90caf9' : '#1976d2', marginTop: 12 }]}>Chief Complaint:</Text>
                <Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.CC}</Text>
              </>
            )}
            {form.HPI && (
              <>
                <Text style={[styles.displayLabel, { fontSize: 14, fontWeight: 'bold', color: isDark ? '#90caf9' : '#1976d2', marginTop: 12 }]}>History of Present Illness:</Text>
                <Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.HPI}</Text>
              </>
            )}
            {form.ROS?.General && (
              <>
                <Text style={[styles.displayLabel, { fontSize: 14, fontWeight: 'bold', color: isDark ? '#90caf9' : '#1976d2', marginTop: 12 }]}>Review of Systems:</Text>
                <Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.ROS.General}</Text>
              </>
            )}
            {form.PMH && (
              <>
                <Text style={[styles.displayLabel, { fontSize: 14, fontWeight: 'bold', color: isDark ? '#90caf9' : '#1976d2', marginTop: 12 }]}>Past Medical History:</Text>
                <Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.PMH}</Text>
              </>
            )}
            {form.FamilyHx && (
              <>
                <Text style={[styles.displayLabel, { fontSize: 14, fontWeight: 'bold', color: isDark ? '#90caf9' : '#1976d2', marginTop: 12 }]}>Family History:</Text>
                <Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.FamilyHx}</Text>
              </>
            )}
            {form.Lifestyle && (
              <>
                <Text style={[styles.displayLabel, { fontSize: 14, fontWeight: 'bold', color: isDark ? '#90caf9' : '#1976d2', marginTop: 12 }]}>Personal & Socioeconomic History:</Text>
                <Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.Lifestyle}</Text>
              </>
            )}
            {form.ADL && (
              <>
                <Text style={[styles.displayLabel, { fontSize: 14, fontWeight: 'bold', color: isDark ? '#90caf9' : '#1976d2', marginTop: 12 }]}>Functional Status:</Text>
                <Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.ADL}</Text>
              </>
            )}
            {form.PhysicalExam?.General && (
              <>
                <Text style={[styles.displayLabel, { fontSize: 14, fontWeight: 'bold', color: isDark ? '#90caf9' : '#1976d2', marginTop: 12 }]}>Physical Examination:</Text>
                <Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.PhysicalExam.General}</Text>
              </>
            )}
            {form.Summary && (
              <>
                <Text style={[styles.displayLabel, { fontSize: 14, fontWeight: 'bold', color: isDark ? '#90caf9' : '#1976d2', marginTop: 12 }]}>Summary & Impression:</Text>
                <Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.Summary}</Text>
              </>
            )}
            {form.Investigations?.Labs && (
              <>
                <Text style={[styles.displayLabel, { fontSize: 14, fontWeight: 'bold', color: isDark ? '#90caf9' : '#1976d2', marginTop: 12 }]}>Investigations:</Text>
                <Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.Investigations.Labs}</Text>
              </>
            )}
            {form.Plan?.Immediate && (
              <>
                <Text style={[styles.displayLabel, { fontSize: 14, fontWeight: 'bold', color: isDark ? '#90caf9' : '#1976d2', marginTop: 12 }]}>Plan:</Text>
                <Text style={[styles.displayText, { color: isDark ? '#fff' : '#111' }]}>{form.Plan.Immediate}</Text>
              </>
            )}

            {/* Edit/Delete/Export Buttons */}
            <View style={styles.actionButtons}>
              <TouchableOpacity
                style={[styles.actionButton, { backgroundColor: isDark ? '#2196F3' : '#1976d2' }]}
                onPress={() => setEditMode(true)}
              >
                <Ionicons name="create-outline" size={20} color="#fff" />
                <Text style={styles.actionButtonText}>Edit</Text>
              </TouchableOpacity>
              {historyExists ? (
                <TouchableOpacity
                  style={[styles.actionButton, { backgroundColor: isDark ? '#388e3c' : '#4caf50' }]}
                  onPress={handleExportPDF}
                >
                  <Ionicons name="download-outline" size={20} color="#fff" />
                  <Text style={styles.actionButtonText}>Export PDF</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                style={[styles.actionButton, { backgroundColor: '#e53935' }]}
                onPress={handleDelete}
              >
                <Ionicons name="trash-outline" size={20} color="#fff" />
                <Text style={styles.actionButtonText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

// Edit Mode Component
const EditMode: React.FC<any> = ({ form, patientData, isDark, updateField, showPaediatric, showHeadToToe, showObsGynae, onSave, calculateGBDAndEDD }) => {
  const inputStyle = (minH = 60) => [styles.input, { color: isDark ? '#fff' : '#111', backgroundColor: isDark ? '#23272e' : '#fff', borderColor: isDark ? '#444' : '#ccc', minHeight: minH }];
  const labelStyle = [styles.label, { color: isDark ? '#fff' : '#111' }];
  const headerStyle = [styles.header, { color: isDark ? '#90caf9' : '#1976d2', fontWeight: 'bold' as const, fontSize: 16 }];

  const handleLMPChange = (text: string) => {
    updateField('LMP', text);
    const { GBD, EDD } = calculateGBDAndEDD(text);
    updateField('GBD', GBD);
    updateField('EDD', EDD);
  };

  return (
    <>
      {/* BIODATA */}
      <Text style={[headerStyle, { fontSize: 18, fontWeight: 'bold' }]}>BIODATA</Text>
      <Text style={labelStyle}>Name</Text>
      <TextInput style={inputStyle()} value={form.Name} onChangeText={(text) => updateField('Name', text)} placeholder="Enter name" placeholderTextColor={isDark ? '#aaa' : '#888'} />
      
      <Text style={labelStyle}>Age</Text>
      <TextInput 
        style={inputStyle()} 
        value={form.Age} 
        onChangeText={(text) => {
          const numericText = text.replace(/[^0-9]/g, '');
          const age = parseInt(numericText) || 0;
          if (age <= 150) {
            updateField('Age', numericText);
          }
        }} 
        placeholder="Enter age (0-150)" 
        placeholderTextColor={isDark ? '#aaa' : '#888'}
        keyboardType="numeric"
      />
      
      <Text style={labelStyle}>Sex</Text>
      <TouchableOpacity style={[inputStyle(), { justifyContent: 'center' }]}>
        <Text style={{ color: form.Sex ? (isDark ? '#fff' : '#111') : (isDark ? '#aaa' : '#888'), fontSize: 16 }}>
          {form.Sex || 'Select Sex'}
        </Text>
      </TouchableOpacity>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
        <TouchableOpacity 
          style={[
            { flex: 1, padding: 10, borderRadius: 4, backgroundColor: form.Sex === 'Male' ? (isDark ? '#2196F3' : '#1976d2') : (isDark ? '#444' : '#ddd') },
          ]}
          onPress={() => updateField('Sex', 'Male')}
        >
          <Text style={{ textAlign: 'center', color: form.Sex === 'Male' ? '#fff' : (isDark ? '#aaa' : '#666'), fontWeight: form.Sex === 'Male' ? 'bold' : 'normal' }}>Male</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[
            { flex: 1, padding: 10, borderRadius: 4, backgroundColor: form.Sex === 'Female' ? (isDark ? '#2196F3' : '#1976d2') : (isDark ? '#444' : '#ddd') },
          ]}
          onPress={() => updateField('Sex', 'Female')}
        >
          <Text style={{ textAlign: 'center', color: form.Sex === 'Female' ? '#fff' : (isDark ? '#aaa' : '#666'), fontWeight: form.Sex === 'Female' ? 'bold' : 'normal' }}>Female</Text>
        </TouchableOpacity>
      </View>
      
      <Text style={labelStyle}>Residence</Text>
      <TextInput style={inputStyle()} value={form.Residence} onChangeText={(text) => updateField('Residence', text)} placeholder="Enter residence" placeholderTextColor={isDark ? '#aaa' : '#888'} />
      
      <Text style={labelStyle}>Religion</Text>
      <TextInput style={inputStyle()} value={form.Religion} onChangeText={(text) => updateField('Religion', text)} placeholder="Enter religion" placeholderTextColor={isDark ? '#aaa' : '#888'} />
      
      <Text style={labelStyle}>Marital Status</Text>
      <TextInput style={inputStyle()} value={form.MaritalStatus} onChangeText={(text) => updateField('MaritalStatus', text)} placeholder="Enter marital status" placeholderTextColor={isDark ? '#aaa' : '#888'} />
      
      <Text style={labelStyle}>Informant</Text>
      <TextInput style={inputStyle()} value={form.Informant} onChangeText={(text) => updateField('Informant', text)} placeholder="Enter informant" placeholderTextColor={isDark ? '#aaa' : '#888'} />
      
      <Text style={labelStyle}>Date of Admission</Text>
      <TextInput style={inputStyle()} value={(patientData && patientData.dateAdmitted) || form.DateOfAdmission || ''} editable={false} placeholder="Auto-populated from registration" placeholderTextColor={isDark ? '#aaa' : '#888'} />

      {form.Sex === 'Female' || form.Sex === 'female' ? (
        <>
          <Text style={labelStyle}>Last Menstrual Period (LMP)</Text>
          <TextInput style={inputStyle()} value={form.LMP} onChangeText={handleLMPChange} placeholder="YYYY-MM-DD" placeholderTextColor={isDark ? '#aaa' : '#888'} />
          
          <Text style={labelStyle}>Gestational Age (GBD)</Text>
          <TextInput style={inputStyle()} value={form.GBD} editable={false} placeholder="Auto-calculated" placeholderTextColor={isDark ? '#aaa' : '#888'} />
          
          <Text style={labelStyle}>Expected Delivery Date (EDD)</Text>
          <TextInput style={inputStyle()} value={form.EDD} editable={false} placeholder="Auto-calculated" placeholderTextColor={isDark ? '#aaa' : '#888'} />
        </>
      ) : null}

      {/* B. CHIEF COMPLAINT */}
      <Text style={headerStyle}>B. Chief Complaint</Text>
      <TextInput style={inputStyle()} value={form.CC} onChangeText={(text) => updateField('CC', text)} placeholder="Chief Complaint" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />

      {/* C. HISTORY OF PRESENT ILLNESS */}
      <Text style={headerStyle}>C. History of Present Illness</Text>
      <TextInput style={inputStyle(80)} value={form.HPI} onChangeText={(text) => updateField('HPI', text)} placeholder="History of Present Illness" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />

      {/* D. REVIEW OF SYSTEMS */}
      <Text style={headerStyle}>D. Review of Systems</Text>
      <TextInput style={inputStyle(80)} value={form.ROS.General} onChangeText={(text) => updateField('ROS.General', text)} placeholder="Enter each item on a new line" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />

      {/* E. PAST MEDICAL HISTORY */}
      <Text style={headerStyle}>E. Past Medical History</Text>
      <TextInput style={inputStyle(80)} value={form.PMH} onChangeText={(text) => updateField('PMH', text)} placeholder="Enter each item on a new line" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />

      {/* F. FAMILY HISTORY */}
      <Text style={headerStyle}>F. Family History</Text>
      <TextInput style={inputStyle(80)} value={form.FamilyHx} onChangeText={(text) => updateField('FamilyHx', text)} placeholder="Enter each item on a new line" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />

      {/* G. PERSONAL / SOCIOECONOMIC HISTORY */}
      <Text style={headerStyle}>G. Personal / Socioeconomic History</Text>
      <TextInput style={inputStyle(80)} value={form.Lifestyle} onChangeText={(text) => updateField('Lifestyle', text)} placeholder="Enter each item on a new line" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />

      {/* H. PAEDIATRIC SECTIONS */}
      {showPaediatric && (
        <>
          <Text style={headerStyle}>H. Paediatric History (Age ≤5)</Text>
          
          <Text style={labelStyle}>Birth History - Antenatal</Text>
          <TextInput style={inputStyle(60)} value={form.PaediatricBirth.Antenatal} onChangeText={(text) => updateField('PaediatricBirth.Antenatal', text)} placeholder="Mother's health, medications, complications" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />
          
          <Text style={labelStyle}>Birth History - Natal</Text>
          <TextInput style={inputStyle(60)} value={form.PaediatricBirth.Natal} onChangeText={(text) => updateField('PaediatricBirth.Natal', text)} placeholder="Mode of delivery, birth weight, Apgar scores" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />
          
          <Text style={labelStyle}>Birth History - Postnatal</Text>
          <TextInput style={inputStyle(60)} value={form.PaediatricBirth.Postnatal} onChangeText={(text) => updateField('PaediatricBirth.Postnatal', text)} placeholder="Early feeding, neonatal illnesses" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />
          
          <Text style={labelStyle}>Developmental Milestones</Text>
          <TextInput style={inputStyle(60)} value={form.Developmental} onChangeText={(text) => updateField('Developmental', text)} placeholder="Motor, language, social, cognitive milestones" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />
          
          <Text style={labelStyle}>Immunization History</Text>
          <TextInput style={inputStyle(60)} value={form.Immunization} onChangeText={(text) => updateField('Immunization', text)} placeholder="Vaccines received & dates" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />
          
          <Text style={labelStyle}>Feeding History</Text>
          <TextInput style={inputStyle(60)} value={form.Feeding} onChangeText={(text) => updateField('Feeding', text)} placeholder="Breastfeeding/formula, weaning, dietary patterns" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />
        </>
      )}

      {/* I. OBSTETRIC & GYNAECOLOGIC HISTORY */}
      {showObsGynae && (
        <>
          <Text style={headerStyle}>I. Obstetric & Gynaecologic History</Text>
          
          <Text style={labelStyle}>Menstrual History</Text>
          <TextInput style={inputStyle(60)} value={form.MenstrualHistory} onChangeText={(text) => updateField('MenstrualHistory', text)} placeholder="Menarche, cycle, flow, dysmenorrhea" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />
          
          <Text style={labelStyle}>Obstetric History</Text>
          <TextInput style={inputStyle(60)} value={form.ObstetricHistory} onChangeText={(text) => updateField('ObstetricHistory', text)} placeholder="Gravida, para, abortions, live births" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />
          
          <Text style={labelStyle}>Contraception/Fertility</Text>
          <TextInput style={inputStyle(60)} value={form.Contraception} onChangeText={(text) => updateField('Contraception', text)} placeholder="Contraception & fertility issues" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />
          
          <Text style={labelStyle}>Menopause Status</Text>
          <TextInput style={inputStyle(60)} value={form.MenopauseStatus} onChangeText={(text) => updateField('MenopauseStatus', text)} placeholder="Menopause status" placeholderTextColor={isDark ? '#aaa' : '#888'} />
        </>
      )}

      {/* J. FUNCTIONAL STATUS */}
      <Text style={headerStyle}>J. Functional Status</Text>
      <TextInput style={inputStyle(80)} value={form.ADL} onChangeText={(text) => updateField('ADL', text)} placeholder="Enter each item on a new line" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />

      {/* K. PHYSICAL EXAMINATION */}
      <Text style={headerStyle}>K. Physical Examination</Text>
      <Text style={labelStyle}>General Exam (appearance, vitals, consciousness)</Text>
      <TextInput style={inputStyle(60)} value={form.PhysicalExam.General} onChangeText={(text) => updateField('PhysicalExam.General', text)} placeholder="Enter each item on a new line" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />

      {showHeadToToe ? (
        <>
          <Text style={labelStyle}>Head-to-Toe Exam (Age &lt;6 months)</Text>
          <TextInput style={inputStyle(60)} value={form.PhysicalExam.HeadToToe} onChangeText={(text) => updateField('PhysicalExam.HeadToToe', text)} placeholder="Comprehensive head-to-toe examination" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />
        </>
      ) : (
        <>
          <Text style={labelStyle}>Systemic Exam (Age ≥6 months)</Text>
          <TextInput style={inputStyle(60)} value={form.PhysicalExam.SystemBased} onChangeText={(text) => updateField('PhysicalExam.SystemBased', text)} placeholder="Skin, head & neck, chest, cardiovascular, abdomen, GU, musculoskeletal, neuro, psych" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />
        </>
      )}

      {/* L. SUMMARY / IMPRESSION */}
      <Text style={headerStyle}>L. Summary / Impression</Text>
      <TextInput style={inputStyle(80)} value={form.Summary} onChangeText={(text) => updateField('Summary', text)} placeholder="Summary & Impression" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />

      {/* M. INVESTIGATIONS */}
      <Text style={headerStyle}>M. Investigations</Text>
      <Text style={labelStyle}>Laboratory Tests</Text>
      <TextInput style={inputStyle(60)} value={form.Investigations.Labs} onChangeText={(text) => updateField('Investigations.Labs', text)} placeholder="Enter each item on a new line" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />
      
      <Text style={labelStyle}>Imaging</Text>
      <TextInput style={inputStyle(60)} value={form.Investigations.Imaging} onChangeText={(text) => updateField('Investigations.Imaging', text)} placeholder="X-ray, ultrasound, CT, MRI, echo" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />
      
      <Text style={labelStyle}>Special Tests</Text>
      <TextInput style={inputStyle(60)} value={form.Investigations.SpecialTests} onChangeText={(text) => updateField('Investigations.SpecialTests', text)} placeholder="ECG, endoscopy, biopsies, hearing/vision" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />

      {/* N. PLAN */}
      <Text style={headerStyle}>N. Plan</Text>
      <Text style={labelStyle}>Immediate Plan</Text>
      <TextInput style={inputStyle(60)} value={form.Plan.Immediate} onChangeText={(text) => updateField('Plan.Immediate', text)} placeholder="Enter each item on a new line" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />
      
      <Text style={labelStyle}>Definitive Management</Text>
      <TextInput style={inputStyle(60)} value={form.Plan.Definitive} onChangeText={(text) => updateField('Plan.Definitive', text)} placeholder="Enter each item on a new line" placeholderTextColor={isDark ? '#aaa' : '#888'} multiline />

      {/* Save Button */}
      <TouchableOpacity
        style={[styles.saveButton, { backgroundColor: isDark ? '#2196F3' : '#1976d2' }]}
        onPress={onSave}
      >
        <Text style={styles.saveButtonText}>Save</Text>
      </TouchableOpacity>
    </>
  );
};

const styles = StyleSheet.create({
  button: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    flex: 1,
    marginHorizontal: 4,
  },
  buttonText: {
    fontWeight: 'bold',
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  label: {
    fontWeight: 'bold',
    marginTop: 12,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    fontSize: 16,
  },
  displayLabel: {
    fontWeight: 'bold',
    marginTop: 12,
    marginBottom: 4,
  },
  displayText: {
    fontSize: 15,
    lineHeight: 20,
    marginBottom: 8,
  },
  saveButton: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
    marginVertical: 20,
  },
  saveButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    marginVertical: 20,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  actionButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
});

export default ComprehensiveHistory;
