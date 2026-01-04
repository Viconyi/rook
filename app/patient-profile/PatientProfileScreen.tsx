import { useTheme } from '@/context/ThemeContext';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import * as Print from 'expo-print';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import React, { useState } from 'react';
import { Animated, Dimensions, Image, KeyboardAvoidingView, Modal, PanResponder, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { WebView } from 'react-native-webview';
import ComprehensiveHistory from './components/patient-history/ComprehensiveHistory';
import PatientSummary from './components/patient-history/PatientSummary';
import ProfileRow from './components/ProfileRow';

export default function PatientProfileScreen() {
  // State for ChatGPT modal
  const [showChatGPTModal, setShowChatGPTModal] = React.useState(false);
  // SBAR AI state
  const [sbarSummary, setSbarSummary] = React.useState<string | null>(null);
  const [sbarLoading, setSbarLoading] = React.useState(false);
  const [sbarError, setSbarError] = React.useState<string | null>(null);
  const [showSBARModal, setShowSBARModal] = React.useState(false);
  // Vital signs state
  const [vitalBP, setVitalBP] = useState('');
  const [vitalSPO2, setVitalSPO2] = useState('');
  const [vitalRR, setVitalRR] = useState('');
  const [vitalPulse, setVitalPulse] = useState('');
  const [vitalTemp, setVitalTemp] = useState('');
  // Ward round draft state
  const [wardRoundDraft, setWardRoundDraft] = React.useState<any>(null);
  const [systemicExamination, setSystemicExamination] = React.useState('');
  const [onExamination, setOnExamination] = React.useState('');

  // Save draft to local state
  const handleSaveWardRoundDraft = () => {
    setWardRoundDraft({
      text: wardRoundText,
      doctor: wardDoctor,
      complaints: todaysComplaints,
      numbered,
      todos: tempTodos,
      attachments: wardRoundAttachments,
      summary: summaryText,
      onExamination,
      systemicExamination,
    });
    setWardRoundModal(false);
  };

  // Resume draft
  const handleResumeWardRound = () => {
    if (!wardRoundDraft) return;
    setWardRoundText(wardRoundDraft.text || '');
    setWardDoctor(wardRoundDraft.doctor || '');
    setTodaysComplaints(wardRoundDraft.complaints || '');
    setNumbered(wardRoundDraft.numbered || false);
    setTempTodos(wardRoundDraft.todos || []);
    setWardRoundAttachments(wardRoundDraft.attachments || []);
    setOnExamination(wardRoundDraft.onExamination || '');
    setSystemicExamination(wardRoundDraft.systemicExamination || '');
    setSummaryText(wardRoundDraft.summary || '');
    setWardRoundModal(true);
  };

  // Automatically bullet each line in Systemic Examination
  const handleSystemicExaminationChange = (text: string) => {
    const lines = text.split('\n');
    const bulletedLines = lines.map(line => {
      const trimmed = line.replace(/^•\s*/, ''); // Remove existing bullet
      return trimmed ? `• ${trimmed}` : '';
    });
    setSystemicExamination(bulletedLines.join('\n'));
  };

  // Automatically bullet each line in On Examination
  const handleOnExaminationChange = (text: string) => {
    const lines = text.split('\n');
    const bulletedLines = lines.map(line => {
      const trimmed = line.replace(/^•\s*/, ''); // Remove existing bullet
      return trimmed ? `• ${trimmed}` : '';
    });
    setOnExamination(bulletedLines.join('\n'));
  };
  // QR code modal state
  const [showQRModal, setShowQRModal] = useState(false);
  // Delete patient and all their To-Dos from AsyncStorage
  const handleDeletePatient = async () => {
    try {
      await AsyncStorage.removeItem(patientKey);
      if (router.canGoBack()) router.back();
      else router.replace('/(tabs)');
    } catch (e) {
      alert('Failed to delete patient: ' + ((e && typeof e === 'object' && 'message' in e) ? (e as any).message : String(e)));
    }
  };
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const router = useRouter();
  const params = useLocalSearchParams();

  // Patient data from params
  const {
    firstName = '',
    lastName = '',
    age = '',
    ageMode = '',
    sex = '',
    ward = '',
    ipNumber = '',
    id = '',
    diagnosis = '',
    bedNumber = '',
  } = params;

  const safeStringParam = (value: unknown) => {
    if (Array.isArray(value)) return String(value[0] ?? '');
    return typeof value === 'string' ? value : value == null ? '' : String(value);
  };

  const safeBooleanParam = (value: unknown) => {
    if (typeof value === 'boolean') return value;
    const s = safeStringParam(value).toLowerCase();
    if (s === 'true') return true;
    if (s === 'false') return false;
    return false;
  };

  const formatDmy = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`;
  };

  const gestationFromLmp = (lmpIso?: string) => {
    if (!lmpIso) return '';
    const lmpDate = new Date(lmpIso);
    if (Number.isNaN(lmpDate.getTime())) return '';
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - lmpDate.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return '0w 0d';
    const weeks = Math.floor(diffDays / 7);
    const days = diffDays % 7;
    return `${weeks}w ${days}d`;
  };

  const [wardRoundModal, setWardRoundModal] = React.useState(false);
  const [wardRoundText, setWardRoundText] = React.useState('');
  const [summaryText, setSummaryText] = React.useState('');
  const [wardDoctor, setWardDoctor] = React.useState('');
  const [wardRoundAttachments, setWardRoundAttachments] = React.useState<any[]>([]);
  const [pendingAttachmentForWardRound, setPendingAttachmentForWardRound] = React.useState(false);
  const [todaysComplaints, setTodaysComplaints] = React.useState('');

  // Automatically number each line in Today's Complaints
  const handleTodaysComplaintsChange = (text: string) => {
    const lines = text.split('\n');
    const numberedLines = lines.map((line, idx) => {
      const trimmed = line.replace(/^\d+\.\s*/, ''); // Remove existing numbers
      return trimmed ? `${idx + 1}. ${trimmed}` : '';
    });
    setTodaysComplaints(numberedLines.join('\n'));
  };

  // State for popup for each button and their selected levels
  const [showPopup, setShowPopup] = React.useState<string | null>(null);
  const [buttonLevels, setButtonLevels] = React.useState<{ [key: string]: string }>({});
  const [numbered, setNumbered] = React.useState(false);
  const [showToDoModal, setShowToDoModal] = React.useState(false);
  const [toDoType, setToDoType] = React.useState('');
  const [toDoDropdownOpen, setToDoDropdownOpen] = React.useState(false);

  // Add state for To Do title/details
  const [toDoTitle, setToDoTitle] = React.useState('');
  const [toDoDetails, setToDoDetails] = React.useState('');
  const [patientData, setPatientData] = React.useState<any>(null);

  // Temporary To Do items added in this session before saving ward round
  const [tempTodos, setTempTodos] = React.useState<any[]>([]);

  // Unique key for this patient
  const patientKey = `patient_${id}`;

  // Load patient data (ward rounds, todos, etc) on mount
  React.useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(patientKey);
        if (stored) setPatientData(JSON.parse(stored));
        else setPatientData({});
      } catch {}
    })();
  }, [id]);

  // Save patient data helper
  const savePatientData = async (data: any) => {
    setPatientData(data);
    await AsyncStorage.setItem(patientKey, JSON.stringify(data));
  };

  // Add To Do from modal to temp list (not persistent until ward round is saved)
  const handleAddTempToDo = () => {
    const patientName = `${firstName} ${lastName}`.trim();
    const newTodo = {
      type: toDoType,
      title: toDoTitle,
      details: toDoDetails,
      createdAt: Date.now(),
      patientId: id,
      patientName,
      age,
      sex,
      ipNumber,
    };
    setTempTodos([
      ...tempTodos,
      newTodo,
    ]);
    setShowToDoModal(false);
    setToDoType('');
    setToDoTitle('');
    setToDoDetails('');
  };

  // Save ward round note
  const handleSaveWardRound = async () => {
    const newNote = {
      text: wardRoundText,
      doctor: wardDoctor,
      complaints: todaysComplaints,
      summary: summaryText,
      numbered,
      createdAt: Date.now(),
      todos: tempTodos, // attach temp todos to this ward round
      attachments: wardRoundAttachments,
      buttonLevels: { ...buttonLevels },
      onExamination,
      systemicExamination,
      vitalBP,
      vitalSPO2,
      vitalRR,
      vitalPulse,
      vitalTemp,
    };
    const updated = {
      ...patientData,
      wardRounds: [...(patientData?.wardRounds || []), newNote],
      todos: [
        ...(patientData?.todos || []),
        ...tempTodos.map(t => ({ ...t, patientId: id })), // ensure all have patientId
      ],
    };
    await savePatientData(updated);
    setWardRoundModal(false);
    setWardRoundText('');
    setSummaryText('');
    setWardDoctor('');
    setTodaysComplaints('');
    setTempTodos([]); // clear temp todos after save
  };

  // Helper to handle numbered input
  const handleWardRoundTextChange = (text: string) => {
    // Always auto-number each line
    const lines = text.split('\n');
    const numberedLines = lines.map((line, idx) => {
      const trimmed = line.replace(/^\d+\.\s*/, ''); // Remove existing numbers
      return trimmed ? `${idx + 1}. ${trimmed}` : '';
    });
    setWardRoundText(numberedLines.join('\n'));
  };

  // Track completed status for todos (persisted in AsyncStorage)
  const handleCompleteTodo = async (idx: number) => {
    const updatedTodos = patientData.todos.map((todo: any, i: number) =>
      i === idx ? { ...todo, completed: true, completedAt: Date.now() } : todo
    );
    await savePatientData({ ...patientData, todos: updatedTodos });
  };

  const handleRevertTodo = async (idx: number) => {
    const updatedTodos = patientData.todos.map((todo: any, i: number) =>
      i === idx ? { ...todo, completed: false, completedAt: undefined } : todo
    );
    await savePatientData({ ...patientData, todos: updatedTodos });
  };

  const handleDeleteTodo = async (idx: number) => {
    const updatedTodos = patientData.todos.filter((_: any, i: number) => i !== idx);
    await savePatientData({ ...patientData, todos: updatedTodos });
  };

  // State for edit To Do modal
  const [showEditTodoModal, setShowEditTodoModal] = React.useState(false);
  const [editTodoIdx, setEditTodoIdx] = React.useState<number | null>(null);
  const [editTodoType, setEditTodoType] = React.useState('');
  const [editTodoTitle, setEditTodoTitle] = React.useState('');
  const [editTodoDetails, setEditTodoDetails] = React.useState('');
  const [editTodoDropdownOpen, setEditTodoDropdownOpen] = React.useState(false);

  // Open edit modal for a specific todo
  const openEditTodoModal = (idx: number) => {
    const todo = patientData.todos[idx];
    setEditTodoIdx(idx);
    setEditTodoType(todo.type);
    setEditTodoTitle(todo.title);
    setEditTodoDetails(todo.details || '');
    setEditTodoDropdownOpen(false);
    setShowEditTodoModal(true);
  };

  // Save edited todo
  const handleSaveEditTodo = async () => {
    if (editTodoIdx === null) return;
    const updatedTodos = patientData.todos.map((todo: any, i: number) =>
      i === editTodoIdx
        ? {
            ...todo,
            type: editTodoType,
            title: editTodoTitle,
            details: editTodoDetails,
          }
        : todo
    );
    await savePatientData({ ...patientData, todos: updatedTodos });
    setShowEditTodoModal(false);
    setEditTodoIdx(null);
    setEditTodoType('');
    setEditTodoTitle('');
    setEditTodoDetails('');
    setEditTodoDropdownOpen(false);
  };

  // Helper to handle numbered input for complete modal
  const handleCompleteTextChange = (text: string) => {
    if (!completeNumbered) {
      setCompleteText(text);
      return;
    }
    const lines = text.split('\n');
    const numberedLines = lines.map((line, idx) => {
      const trimmed = line.replace(/^\d+\.\s*/, '');
      return trimmed ? `${idx + 1}. ${trimmed}` : '';
    });
    setCompleteText(numberedLines.join('\n'));
  };

  // Handle file attachment (show modal)
  const handleAttachFile = async () => {
    setShowAttachModal(true);
  };

  // Handle attach file options (real logic)
  const handleTakePhoto = async () => {
    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.7,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setWardRoundAttachments([...wardRoundAttachments, {
          name: result.assets[0].fileName || 'photo.jpg',
          uri: result.assets[0].uri,
          type: result.assets[0].type || 'image',
        }]);
      }
    } catch {}
    setShowAttachModal(false);
  };

  const handleChooseFromGallery = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.7,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setWardRoundAttachments([...wardRoundAttachments, {
          name: result.assets[0].fileName || 'gallery-image.jpg',
          uri: result.assets[0].uri,
          type: result.assets[0].type || 'image',
        }]);
      }
    } catch {}
    setShowAttachModal(false);
  };

  // Submit completion
  const handleSubmitComplete = async () => {
    if (completeIdx === null) return;
    const updatedTodos = patientData.todos.map((todo: any, i: number) =>
      i === completeIdx
        ? {
            ...todo,
            completed: true,
            completedAt: Date.now(),
            result: completeText,
            resultNumbered: completeNumbered,
            attachedFile,
          }
        : todo
    );
    await savePatientData({ ...patientData, todos: updatedTodos });
    setShowCompleteModal(false);
    setCompleteIdx(null);
    setCompleteText('');
    setCompleteNumbered(false);
    setAttachedFile(null);
  };

  // Add these state declarations near the other modal states
  const [showCompleteModal, setShowCompleteModal] = React.useState(false);
  const [completeIdx, setCompleteIdx] = React.useState<number | null>(null);
  const [completeText, setCompleteText] = React.useState('');
  const [completeNumbered, setCompleteNumbered] = React.useState(false);
  const [attachedFile, setAttachedFile] = React.useState<any>(null);
  const [showAttachModal, setShowAttachModal] = React.useState(false);

  // State for delete To Do confirmation modal
  const [showDeleteTodoModal, setShowDeleteTodoModal] = React.useState(false);
  const [deleteTodoIdx, setDeleteTodoIdx] = React.useState<number | null>(null);

  // Open delete confirmation modal (for both completed and pending todos)
  const openDeleteTodoModal = (idx: number) => {
    setDeleteTodoIdx(idx);
    setShowDeleteTodoModal(true);
  };

  // Confirm delete
  const confirmDeleteTodo = async () => {
    if (deleteTodoIdx === null) return;
    const updatedTodos = patientData.todos.filter((_: any, i: number) => i !== deleteTodoIdx);
    await savePatientData({ ...patientData, todos: updatedTodos });
    setShowDeleteTodoModal(false);
    setDeleteTodoIdx(null);
  };

  // State for revert To Do confirmation modal
  const [showRevertTodoModal, setShowRevertTodoModal] = React.useState(false);
  const [revertTodoIdx, setRevertTodoIdx] = React.useState<number | null>(null);

  // Open revert confirmation modal
  const openRevertTodoModal = (idx: number) => {
    setRevertTodoIdx(idx);
    setShowRevertTodoModal(true);
  };

  // Confirm revert
  const confirmRevertTodo = async () => {
    if (revertTodoIdx === null) return;
    const updatedTodos = patientData.todos.map((todo: any, i: number) =>
      i === revertTodoIdx ? { ...todo, completed: false, completedAt: undefined } : todo
    );
    await savePatientData({ ...patientData, todos: updatedTodos });
    setShowRevertTodoModal(false);
    setRevertTodoIdx(null);
  };

  // Add To Do from main page (not in ward round modal)
  const handleAddMainTodo = async () => {
    if (!toDoType || !toDoTitle) return;
    const patientName = `${firstName} ${lastName}`.trim();
    const newTodo = {
      type: toDoType,
      title: toDoTitle,
      details: toDoDetails,
      createdAt: Date.now(),
      patientId: id,
      patientName,
      age,
      sex,
      ipNumber,
    };
    const updated = {
      ...patientData,
      todos: [...(patientData?.todos || []), newTodo],
    };
    await savePatientData(updated);
    setShowToDoModal(false);
    setToDoType('');
    setToDoTitle('');
    setToDoDetails('');
  };

  // Add this function near other modal openers
  const openCompleteModal = (idx: number) => {
    setCompleteIdx(idx);
    setCompleteText('');
    setCompleteNumbered(false);
    setAttachedFile(null);
    setShowCompleteModal(true);
  };

  // State for view To Do modal
  const [showViewTodoModal, setShowViewTodoModal] = React.useState(false);
  const [viewTodoIdx, setViewTodoIdx] = React.useState<number | null>(null);

  // State for full screen image viewer with zoom
  const [showImageViewer, setShowImageViewer] = React.useState(false);
  const [imageViewerUri, setImageViewerUri] = React.useState<string | null>(null);

  // Zoom and pan state for image viewer
  const scale = React.useRef(new Animated.Value(1)).current;
  const lastScale = React.useRef(1);
  const pan = React.useRef(new Animated.ValueXY()).current;
  const lastPan = React.useRef({ x: 0, y: 0 });

  // PanResponder for pinch and pan gestures (fix: use a mutable object for gesture state)
  const gestureStateRef = React.useRef({
    initialDistance: null as number | null,
    initialScale: 1,
  });

  const panResponder = React.useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt, gestureState) => {
  lastPan.current = { x: (pan.x as any)._value ?? 0, y: (pan.y as any)._value ?? 0 };
  lastScale.current = (scale as any)._value ?? 1;
        gestureStateRef.current.initialDistance = null;
        gestureStateRef.current.initialScale = lastScale.current;
      },
      onPanResponderMove: (evt, gestureState) => {
        if (gestureState.numberActiveTouches === 2) {
          // Pinch zoom
          const touches = evt.nativeEvent.touches;
          if (touches.length === 2) {
            const dx = touches[0].pageX - touches[1].pageX;
            const dy = touches[0].pageY - touches[1].pageY;
            const distance = Math.sqrt(dx * dx + dy * dy);
            if (!gestureStateRef.current.initialDistance) {
              gestureStateRef.current.initialDistance = distance;
              gestureStateRef.current.initialScale = lastScale.current;
            } else {
              let nextScale = gestureStateRef.current.initialScale * (distance / gestureStateRef.current.initialDistance);
              nextScale = Math.max(1, Math.min(nextScale, 4));
              scale.setValue(nextScale);
            }
          }
  } else if (gestureState.numberActiveTouches === 1 && ((scale as any)._value ?? 1) > 1) {
          // Pan
          let newX = lastPan.current.x + gestureState.dx;
          let newY = lastPan.current.y + gestureState.dy;
          pan.setValue({ x: newX, y: newY });
        }
      },
      onPanResponderRelease: () => {
        gestureStateRef.current.initialDistance = null;
        gestureStateRef.current.initialScale = 1;
      },
      onPanResponderTerminationRequest: () => true,
    })
  ).current;

  // Reset zoom/pan when closing image viewer
  React.useEffect(() => {
    if (!showImageViewer) {
      scale.setValue(1);
      pan.setValue({ x: 0, y: 0 });
    }
  }, [showImageViewer]);

  // Open view modal for a specific todo
  const handleViewTodo = (idx: number) => {
    setViewTodoIdx(idx);
    setShowViewTodoModal(true);
  };

  // Open image viewer for attached file
  const handleViewAttachment = (uri: string) => {
    setImageViewerUri(uri);
    setShowImageViewer(true);
  };

  const [showAttachmentViewer, setShowAttachmentViewer] = React.useState(false);
  const [attachmentViewerUri, setAttachmentViewerUri] = React.useState<string | null>(null);
  const [attachmentViewerName, setAttachmentViewerName] = React.useState('');

  const isLikelyImageUri = (uri: string) => {
    const u = (uri || '').toLowerCase();
    return (
      u.startsWith('data:image/') ||
      u.endsWith('.jpg') ||
      u.endsWith('.jpeg') ||
      u.endsWith('.png') ||
      u.endsWith('.webp') ||
      u.endsWith('.gif') ||
      u.endsWith('.heic')
    );
  };

  const openAttachment = (uri: string, name?: string) => {
    if (!uri) return;
    if (isLikelyImageUri(uri)) {
      handleViewAttachment(uri);
      return;
    }
    setAttachmentViewerUri(uri);
    setAttachmentViewerName(name || 'Attachment');
    setShowAttachmentViewer(true);
  };

  // State for view ward rounds modal
  const [showWardRoundsModal, setShowWardRoundsModal] = React.useState(false);

  // Patient summary modal state
  const [showPatientSummaryModal, setShowPatientSummaryModal] = React.useState(false);
  const [patientSummaryInput, setPatientSummaryInput] = React.useState('');

  const openPatientSummaryModal = () => {
    setPatientSummaryInput(patientData?.summary || '');
    setShowPatientSummaryModal(true);
  };

  const handleSavePatientSummary = async () => {
    const updated = { ...patientData, summary: patientSummaryInput };
    await savePatientData(updated);
    setPatientData(updated);
    setShowPatientSummaryModal(false);
  };

  const handleDeletePatientSummary = async () => {
    const updated = { ...patientData, summary: '' };
    await savePatientData(updated);
    setPatientData(updated);
  };

  // Comprehensive history modal state
  const [showComprehensiveHistoryModal, setShowComprehensiveHistoryModal] = React.useState(false);

  // Helper to toggle selection
  // (Removed duplicate toggleWardRoundSelection to fix redeclaration error)

  // --- Real-time update for ward round results ---
  // This effect will update the wardRounds state with the latest To Do results
  React.useEffect(() => {
    if (!patientData?.wardRounds || !patientData?.todos) return;
    // Map through wardRounds and update each todo with the latest result from patientData.todos
    const updatedWardRounds = patientData.wardRounds.map((wr: any) => {
      if (!wr.todos) return wr;
      const updatedTodos = wr.todos.map((todo: any) => {
        const globalTodo = patientData.todos.find((pt: any) => pt.createdAt === todo.createdAt);
        return globalTodo ? { ...todo, ...globalTodo } : todo;
      });
      return { ...wr, todos: updatedTodos };
    });
    // Only update if changed (avoid infinite loop)
    if (
      JSON.stringify(updatedWardRounds) !== JSON.stringify(patientData.wardRounds)
    ) {
      setPatientData((prev: any) => ({
        ...prev,
        wardRounds: updatedWardRounds,
      }));
    }
  }, [patientData?.todos]);

  // Export handler: export patient profile as a text file and share
  const handleExport = async () => {
    if (!patientData) {
      alert('No patient data to export.');
      return;
    }
    try {
      // Compose export text in the requested format
      const createdOn = id ? new Date(Number(id)).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
      let exportText = '';
      exportText += `Patient 1\n\n`;
      exportText += `Patient Information\n\n`;
      exportText += `Name: ${firstName} ${lastName}\n`;
      exportText += `Age: ${age} ${ageMode}\n`;
      exportText += `Sex: ${sex}\n`;
      exportText += `IP Number: ${ipNumber}\n`;
      exportText += `Created On: ${createdOn}\n\n`;
      exportText += `Tests / Tasks\n\n`;
      exportText += `Test Name\tType\tStatus\tDetails / Notes\tCreated On\n`;
      (patientData.todos || []).forEach((todo: any) => {
        const status = todo.completed ? 'Done ✅' : 'Pending';
        const created = todo.createdAt ? new Date(todo.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
        exportText += `${todo.title}\t${todo.type}\t${status}\t${todo.details || ''}\t${created}\n`;
      });
      // Generate file name: FirstnameLastname_YYYYMMDD.txt
      const safeName = `${firstName}_${lastName}`.replace(/[^a-zA-Z0-9]/g, '');
      const dateStr = new Date().toISOString().slice(0,10).replace(/-/g,'')
      const fileName = `${safeName}_${dateStr}.txt`;
      const baseDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
      if (!baseDir) throw new Error('No writable filesystem directory available.');
      const fileUri = baseDir + fileName;
      await FileSystem.writeAsStringAsync(fileUri, exportText, { encoding: FileSystem.EncodingType.UTF8 });
      await Sharing.shareAsync(fileUri, {
        mimeType: 'text/plain',
        dialogTitle: 'Export Patient To Do List (.txt)',
      });
    } catch (e) {
      alert('Export failed: ' + (e && (e as any).message ? (e as any).message : e));
    }
  };

  // State for export date picker
  const [showExportDatePicker, setShowExportDatePicker] = React.useState(false);

  // Export PDF for selected ward round date
  const handleExportWardRoundPDF = async (date: Date) => {
    if (!patientData?.wardRounds) return;
    // Filter ward rounds by selected date (ignoring time)
    const selectedDateStr = date.toISOString().slice(0, 10);
    const rounds = patientData.wardRounds.filter((wr: any) => {
      const wrDate = new Date(wr.createdAt);
      return wrDate.toISOString().slice(0, 10) === selectedDateStr;
    });
    if (!rounds.length) {
      alert('No ward rounds found for the selected date.');
      return;
    }
    // Generate modern style HTML for PDF
    const html = `
      <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Arial, sans-serif; margin: 24px; color: #222; }
          h1 { color: #1976d2; font-size: 2em; margin-bottom: 0.2em; }
          h2 { color: #2196F3; font-size: 1.2em; margin-top: 1.2em; margin-bottom: 0.2em; }
          .info { margin-bottom: 1em; }
          .card { border-radius: 12px; border-left: 6px solid #1976d2; background: #f7fafd; margin-bottom: 24px; padding: 18px 18px 12px 18px; }
          .label { color: #1976d2; font-weight: bold; }
          .section { margin-top: 10px; }
          .todo { margin-left: 12px; margin-bottom: 6px; }
          ul, ol { margin: 0 0 0 18px; padding: 0; }
          li { display: list-item; margin-bottom: 6px; margin-left: 0; }
        </style>
      </head>
      <body>
        <h1>Ward Round Report</h1>
        <div class="info">
          <div><span class="label">Name:</span> ${firstName} ${lastName}</div>
          <div><span class="label">Age:</span> ${age} ${ageMode}</div>
          <div><span class="label">Sex:</span> ${sex}</div>
          <div><span class="label">Diagnosis:</span> ${diagnosis}</div>
        </div>
        ${rounds.map((wr: any, idx: number) => `
          <div class="card">
            <h2>${idx + 1}. Ward Round by ${wr.doctor || 'Unknown'} (${new Date(wr.createdAt).toLocaleString()})</h2>
            ${wr.complaints ? `<div class="section"><span class="label">Complaints:</span> ${wr.complaints}</div>` : ''}
            ${wr.onExamination ? `<div class="section"><span class="label">On Examination:</span> ${wr.onExamination}</div>` : ''}
            ${wr.systemicExamination ? `<div class="section"><span class="label">Systemic Examination:</span> ${wr.systemicExamination}</div>` : ''}
            ${(wr.vitalBP || wr.vitalSPO2 || wr.vitalRR || wr.vitalPulse || wr.vitalTemp) ? `<div class="section"><span class="label">Vitals:</span> ${[wr.vitalBP ? `BP: ${wr.vitalBP} mmHg` : '', wr.vitalSPO2 ? `SPO2: ${wr.vitalSPO2}%` : '', wr.vitalRR ? `RR: ${wr.vitalRR}/min` : '', wr.vitalPulse ? `Pulse: ${wr.vitalPulse}/min` : '', wr.vitalTemp ? `Temp: ${wr.vitalTemp}°C` : ''].filter(Boolean).join(' | ')}</div>` : ''}
            <div class="section"><span class="label">Main Notes:</span> ${wr.text || ''}</div>
            ${wr.todos && wr.todos.length > 0 ? `<div class="section"><span class="label">To Dos:</span><ul>${wr.todos.map((todo: any, tIdx: number) => `<li class="todo">${todo.title} (${todo.type}) - ${todo.details || ''} ${todo.completed ? '✅' : '⏳'}</li>`).join('')}</ul></div>` : ''}
          </div>
        `).join('')}
      </body>
      </html>
    `;
    try {
      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Export Ward Round PDF' });
    } catch (e) {
      alert('Export failed: ' + (e && (e as any).message ? (e as any).message : e));
    }
  };

  // In the View Ward Rounds Modal, update each ward round card:
  // Track selected ward rounds
  const [selectedWardRounds, setSelectedWardRounds] = React.useState<number[]>([]);

  // Toggle ward round selection
  const toggleWardRoundSelection = (idx: number) => {
    setSelectedWardRounds(prev =>
      prev.includes(idx) ? prev.filter(i => i !== idx) : [...prev, idx]
    );
  };

  // Plan editing state
  const [showEditPlanModal, setShowEditPlanModal] = React.useState(false);
  const [editPlanText, setEditPlanText] = React.useState('');
  const [editPlanWardRoundIdx, setEditPlanWardRoundIdx] = React.useState<number | null>(null);

  const openEditPlanModal = (wardRoundIdx: number, currentPlan: string) => {
    setEditPlanText(currentPlan);
    setEditPlanWardRoundIdx(wardRoundIdx);
    setShowEditPlanModal(true);
  };

  const handleSavePlan = async () => {
    if (editPlanWardRoundIdx !== null) {
      const updatedWardRounds = [...(patientData?.wardRounds || [])];
      updatedWardRounds[editPlanWardRoundIdx] = {
        ...updatedWardRounds[editPlanWardRoundIdx],
        summary: editPlanText,
      };
      await savePatientData({ ...patientData, wardRounds: updatedWardRounds });
      setShowEditPlanModal(false);
      setEditPlanText('');
      setEditPlanWardRoundIdx(null);
    }
  };

  const handleDeletePlan = async () => {
    if (editPlanWardRoundIdx !== null) {
      const updatedWardRounds = [...(patientData?.wardRounds || [])];
      updatedWardRounds[editPlanWardRoundIdx] = {
        ...updatedWardRounds[editPlanWardRoundIdx],
        summary: '',
      };
      await savePatientData({ ...patientData, wardRounds: updatedWardRounds });
      setShowEditPlanModal(false);
      setEditPlanText('');
      setEditPlanWardRoundIdx(null);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: isDark ? '#181a20' : '#fff' }}
      contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }}
      keyboardShouldPersistTaps="handled"
    >
      {/* SBAR AI Summary Section */}
      <View style={{ marginHorizontal: 24, marginTop: 18, marginBottom: 0, padding: 0 }}>
        {/* Removed SBAR Summary (AI) title */}
        {/* Removed Generate SBAR in ChatGPT button */}
      </View>

      {/* Patient Summary Modal */}
      <Modal
        visible={showPatientSummaryModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowPatientSummaryModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ width: '92%', maxWidth: 420, borderRadius: 16, padding: 18, backgroundColor: isDark ? '#23272e' : '#fff' }}>
            <Text style={{ fontSize: 18, fontWeight: 'bold', color: isDark ? '#90caf9' : '#1976d2', marginBottom: 10 }}>Add Patient Summary</Text>
            <TextInput
              style={[styles.wardDoctorInput, { minHeight: 100, textAlignVertical: 'top', color: isDark ? '#fff' : '#111', backgroundColor: isDark ? '#23272e' : '#fff' }]}
              placeholder="Brief summary..."
              placeholderTextColor={isDark ? '#aaa' : '#888'}
              value={patientSummaryInput}
              onChangeText={setPatientSummaryInput}
              multiline
              numberOfLines={4}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
              <TouchableOpacity onPress={() => setShowPatientSummaryModal(false)} style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8, backgroundColor: '#888', marginRight: 8 }}>
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSavePatientSummary} style={{ paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8, backgroundColor: isDark ? '#2196F3' : '#1976d2' }}>
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      {/* SBAR Modal Popup */}
      <Modal
        visible={showSBARModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowSBARModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: isDark ? '#23272e' : '#fff', borderRadius: 18, padding: 24, width: '90%', maxWidth: 420, alignItems: 'center' }}>
            {/* Removed SBAR Summary (AI) title in modal */}
            {sbarLoading && (
              <Text style={{ color: isDark ? '#aaa' : '#888', fontSize: 16, marginBottom: 8 }}>Generating summary...</Text>
            )}
            {sbarError && (
              <Text style={{ color: '#e53935', fontSize: 15, marginBottom: 6 }}>{sbarError}</Text>
            )}
            {sbarSummary && (
              <ScrollView style={{ maxHeight: 300, width: '100%' }}>
                <Text style={{ color: isDark ? '#fff' : '#222', fontSize: 16, lineHeight: 22 }}>{sbarSummary}</Text>
              </ScrollView>
            )}
            <TouchableOpacity
              style={{ marginTop: 18, backgroundColor: isDark ? '#2196F3' : '#1976d2', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 28 }}
              onPress={() => setShowSBARModal(false)}
            >
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      {/* ChatGPT WebView Modal */}
      <Modal
        visible={showChatGPTModal}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setShowChatGPTModal(false)}
      >
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 12, backgroundColor: isDark ? '#23272e' : '#e3f2fd' }}>
            <Text style={{ flex: 1, color: isDark ? '#fff' : '#1976d2', fontWeight: 'bold', fontSize: 18 }}>ChatGPT</Text>
            <TouchableOpacity onPress={() => setShowChatGPTModal(false)} style={{ marginLeft: 12 }}>
              <Ionicons name="close-circle" size={32} color={isDark ? '#fff' : '#1976d2'} />
            </TouchableOpacity>
          </View>
          <WebView
            source={{ uri: 'https://chat.openai.com/' }}
            style={{ flex: 1 }}
            startInLoadingState
            javaScriptEnabled
            domStorageEnabled
          />
        </View>
      </Modal>
      <View style={[styles.header, { backgroundColor: isDark ? '#23272e' : '#e3f2fd', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TouchableOpacity
            onPress={() => {
              if (router.canGoBack()) router.back();
              else router.replace('/(tabs)');
            }}
            style={{ padding: 6, marginRight: 6 }}
            accessibilityLabel="Back"
          >
            <Ionicons name="chevron-back" size={28} color={isDark ? '#fff' : '#1976d2'} />
          </TouchableOpacity>
          <Ionicons name="person-circle" size={72} color={isDark ? '#2196F3' : '#1976d2'} />
          <View style={{ marginLeft: 12 }}>
            <Text style={{ color: isDark ? '#fff' : '#0a7ea4', fontSize: 28, fontWeight: 'bold', marginTop: 8, marginBottom: 4 }}>
              {firstName} {lastName}
            </Text>
            <Text style={{ color: isDark ? '#aaa' : '#333', fontSize: 16 }}>
              {sex} • {age} {ageMode}
            </Text>
          </View>
        </View>
        <TouchableOpacity
          onPress={handleExport}
          style={{
            backgroundColor: isDark ? '#2196F3' : '#1976d2',
            borderRadius: 24,
            padding: 10,
            marginLeft: 8,
            alignSelf: 'flex-start'
          }}
          accessibilityLabel="Export"
        >
          <Ionicons name="download-outline" size={28} color="#fff" />
        </TouchableOpacity>
      </View>
      <View style={styles.section}>
  <ProfileRow label="Ward" value={typeof ward === 'string' ? ward : Array.isArray(ward) ? ward.join(', ') : ''} isDark={isDark} icon={"bed" as any} />
  <ProfileRow label="Bed Number" value={typeof bedNumber === 'string' ? bedNumber : Array.isArray(bedNumber) ? bedNumber.join(', ') : ''} isDark={isDark} icon={"bed" as any} />
  <ProfileRow label="IP Number" value={typeof ipNumber === 'string' ? ipNumber : Array.isArray(ipNumber) ? ipNumber.join(', ') : ''} isDark={isDark} icon={"document-text-outline" as any} />
  <ProfileRow label="Sex" value={typeof sex === 'string' ? sex : Array.isArray(sex) ? sex.join(', ') : ''} isDark={isDark} icon={"male-female" as any} />
  <ProfileRow label="Age" value={`${age} ${ageMode}`} isDark={isDark} icon={"calendar-outline" as any} />
  {(() => {
    const gravid = safeBooleanParam((params as any).gravid) || Boolean(patientData?.gravid);
    const para = safeStringParam((params as any).para || patientData?.para);
    const paraLiving = safeStringParam((params as any).paraLiving || patientData?.paraLiving);
    const gravidity = safeStringParam((params as any).gravidity || patientData?.gravidity);
    const lmp = safeStringParam((params as any).lmp || patientData?.lmp);
    const edd = safeStringParam((params as any).edd || patientData?.edd);

    const hasObs = Boolean(gravid || para || paraLiving || gravidity || lmp || edd);
    if (!hasObs) return null;

    const parityLabel = (para || paraLiving || (gravidity && gravid))
      ? `${para || '0'}+${paraLiving || '0'}${gravidity && gravid ? `; G${gravidity}` : ''}`
      : '';

    const gbdLabel = lmp ? gestationFromLmp(lmp) : '';
    const lmpLabel = lmp ? formatDmy(lmp) : '';
    const eddLabel = edd ? formatDmy(edd) : '';

    return (
      <>
        {parityLabel ? (
          <ProfileRow label="Parity" value={parityLabel} isDark={isDark} icon={"female" as any} />
        ) : null}
        {lmpLabel ? (
          <ProfileRow label="LMP" value={lmpLabel} isDark={isDark} icon={"calendar-outline" as any} />
        ) : null}
        {gbdLabel ? (
          <ProfileRow label="GBD" value={gbdLabel} isDark={isDark} icon={"time-outline" as any} />
        ) : null}
        {eddLabel ? (
          <ProfileRow label="EDD" value={eddLabel} isDark={isDark} icon={"calendar-outline" as any} />
        ) : null}
      </>
    );
  })()}
  {/* Date of Admission (Days in Ward) */}
  {(() => {
    // Try to get dateOfAdmission from params or patientData
    let dateOfAdmission = '';
    if (params.dateOfAdmission) {
      dateOfAdmission = Array.isArray(params.dateOfAdmission) ? params.dateOfAdmission[0] : params.dateOfAdmission;
    } else if (patientData && patientData.dateOfAdmission) {
      dateOfAdmission = patientData.dateOfAdmission;
    }
    let daysInWard = '';
    let formattedDate = '';
    if (dateOfAdmission) {
      const d = new Date(dateOfAdmission);
      const now = new Date();
      // Format DD/MM/YY
      formattedDate = `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth()+1).toString().padStart(2, '0')}/${d.getFullYear().toString().slice(-2)}`;
      // Calculate days in ward
      const diff = Math.floor((now.getTime() - d.setHours(0,0,0,0)) / (1000*60*60*24)) + 1;
      daysInWard = diff > 0 ? diff.toString() : '1';
    }
    return (
      <ProfileRow
        label="Admitted:"
        value={dateOfAdmission ? `${formattedDate} (${daysInWard} day${daysInWard === '1' ? '' : 's'})` : '—'}
        isDark={isDark}
        icon={"calendar" as any}
      />
    );
  })()}
  <ProfileRow label="Diagnosis" value={typeof diagnosis === 'string' ? diagnosis : Array.isArray(diagnosis) ? diagnosis.join(', ') : ''} isDark={isDark} icon={"medkit-outline" as any} />
      </View>
      {/* QR Code Modal */}
      <Modal
        visible={showQRModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowQRModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: isDark ? '#23272e' : '#fff', borderRadius: 16, padding: 28, alignItems: 'center', width: 320 }}>
            <Text style={{ fontSize: 20, fontWeight: 'bold', color: isDark ? '#fff' : '#0a7ea4', marginBottom: 18 }}>Scan to Import Patient</Text>
            <QRCode
              value={JSON.stringify({ id, firstName, lastName, age, ageMode, sex, ward, ipNumber, diagnosis })}
              size={200}
              backgroundColor={isDark ? '#23272e' : '#fff'}
              color={isDark ? '#fff' : '#0a7ea4'}
            />
            <Text style={{ color: isDark ? '#aaa' : '#333', fontSize: 15, marginTop: 18, textAlign: 'center' }}>
              Let another user scan this QR in their app to import this patient profile.
            </Text>
            <TouchableOpacity
              style={{ marginTop: 22, backgroundColor: isDark ? '#2196F3' : '#0a7ea4', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 24 }}
              onPress={() => setShowQRModal(false)}
            >
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      {/* Patient Summary (rendered above ward-round controls) */}
      <PatientSummary 
        patientData={patientData} 
        isDark={isDark} 
        onEdit={openPatientSummaryModal}
        onDelete={handleDeletePatientSummary}
      />

      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={[
            styles.actionButton,
            { backgroundColor: isDark ? '#5c6bc0' : '#e8eaf6' },
          ]}
          onPress={() => setShowComprehensiveHistoryModal(true)}
        >
          <Text
            style={[styles.actionButtonText, { color: isDark ? '#fff' : '#283593' }]}
            numberOfLines={1}
            ellipsizeMode="tail"
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            Comprehensive History
          </Text>
        </TouchableOpacity>
        {wardRoundDraft && (
          // If a draft exists and at least one required field is incomplete, show Resume Ward Round in red
          (!wardRoundDraft.text || !wardRoundDraft.doctor || !wardRoundDraft.complaints) ? (
            <TouchableOpacity
              style={[
                styles.actionButton,
                { backgroundColor: '#d32f2f' }, // Red
              ]}
              onPress={handleResumeWardRound}
            >
              <Text
                style={[styles.actionButtonText, { color: '#fff' }]}
                numberOfLines={1}
                ellipsizeMode="tail"
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                Resume Ward Round
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[
                styles.actionButton,
                { backgroundColor: isDark ? '#2196F3' : '#0a7ea4' },
              ]}
              onPress={() => setWardRoundModal(true)}
            >
              <Text
                style={styles.actionButtonText}
                numberOfLines={1}
                ellipsizeMode="tail"
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                Add Ward Rounds
              </Text>
            </TouchableOpacity>
          )
        )}
        {!wardRoundDraft && (
          <TouchableOpacity
            style={[
              styles.actionButton,
              { backgroundColor: isDark ? '#2196F3' : '#0a7ea4' },
            ]}
            onPress={() => setWardRoundModal(true)}
          >
            <Text
              style={styles.actionButtonText}
              numberOfLines={1}
              ellipsizeMode="tail"
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              Add Ward Rounds
            </Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[
            styles.actionButton,
            { backgroundColor: isDark ? '#388e3c' : '#e8f5e9' },
          ]}
          onPress={() => setShowWardRoundsModal(true)}
        >
          <Text
            style={[styles.actionButtonText, { color: isDark ? '#fff' : '#388e3c' }]}
            numberOfLines={1}
            ellipsizeMode="tail"
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            View Ward Rounds
          </Text>
        </TouchableOpacity>
      </View>

      {/* To Do List */}
      <View style={{ marginHorizontal: 24, marginTop: 8 }}>
        <Text style={{ color: isDark ? '#90caf9' : '#1976d2', fontWeight: 'bold', fontSize: 18, marginBottom: 8 }}>
          To Do List
        </Text>
        {/* Add To Do Button below To Do List title */}
        <TouchableOpacity
          style={[
            styles.addToDoButton,
            { backgroundColor: isDark ? '#388e3c' : '#4caf50', marginBottom: 12 }
          ]}
          onPress={() => setShowToDoModal(true)}
        >
          <Text style={[
            styles.addToDoButtonText,
            { color: '#fff' }
          ]}>Add To Do</Text>
        </TouchableOpacity>
        {patientData?.todos && patientData.todos.length > 0 ? (
          (patientData.todos as Array<any>).map((todo: any, idx: number) => (
            <View
              key={todo.createdAt ? String(todo.createdAt) : String(idx)}
              style={{
                backgroundColor: isDark ? '#23272e' : '#f7fafd',
                borderRadius: 10,
                padding: 14,
                marginBottom: 10,
                borderLeftWidth: 4,
                borderLeftColor:
                  todo.type === 'LAB'
                    ? (isDark ? '#ffb300' : '#ff9800')
                    : todo.type === 'IMAGING'
                    ? (isDark ? '#1976d2' : '#2196F3')
                    : (isDark ? '#43a047' : '#4caf50'),
                flexDirection: 'row',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: isDark ? '#fff' : '#111', fontWeight: 'bold', fontSize: 16, marginBottom: 2 }}>
                  {idx + 1}. {todo.title}
                </Text>
                <Text style={{ color: isDark ? '#90caf9' : '#1976d2', fontSize: 14, marginBottom: 2 }}>
                  {todo.type}
                </Text>
                {todo.details ? (
                  <Text style={{ color: isDark ? '#ccc' : '#444', fontSize: 15, marginTop: 2 }}>
                    {todo.details}
                  </Text>
                ) : null}
                <Text style={{ color: isDark ? '#aaa' : '#888', fontSize: 12, marginTop: 6 }}>
                  {new Date(todo.createdAt).toLocaleString()}
                </Text>
              </View>
              <View style={{ alignItems: 'center', minWidth: 70 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 0, marginBottom: 4 }}>
                  {!todo.completed ? (
                    <>
                      {/* Complete */}
                      <TouchableOpacity
                        onPress={() => openCompleteModal(idx)}
                        style={{ marginHorizontal: 6 }}
                        accessibilityLabel="Complete"
                      >
                        <Ionicons name="checkmark-done-circle-outline" size={30} color={isDark ? '#43a047' : '#388e3c'} />
                      </TouchableOpacity>
                      {/* Edit */}
                      <TouchableOpacity
                        onPress={() => openEditTodoModal(idx)}
                        style={{ marginHorizontal: 6 }}
                        accessibilityLabel="Edit"
                      >
                        <Ionicons name="create-outline" size={28} color={isDark ? '#90caf9' : '#1976d2'} />
                      </TouchableOpacity>
                      {/* Delete */}
                      <TouchableOpacity
                        onPress={() => openDeleteTodoModal(idx)}
                        style={{ marginHorizontal: 6 }}
                        accessibilityLabel="Delete"
                      >
                        <Ionicons name="trash-outline" size={28} color="#e53935" />
                      </TouchableOpacity>
                    </>
                  ) : (
                    <>
                {/* Revert */}
                <TouchableOpacity
                  onPress={() => openRevertTodoModal(idx)}
                  style={{ marginHorizontal: 6 }}
                  accessibilityLabel="Revert"
                >
                  <Ionicons name="arrow-undo-circle-outline" size={30} color={isDark ? '#ffb300' : '#ff9800'} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={{
                    backgroundColor: '#43a047',
                    paddingVertical: 12,
                    paddingHorizontal: 28,
                    borderRadius: 8,
                  }}
                  onPress={() => {
                    // If ward round modal is open, add to tempTodos, else add to main todos
                    if (wardRoundModal) {
                      handleAddTempToDo();
                    } else {
                      handleAddMainTodo();
                    }
                  }}
                  disabled={!toDoType || !toDoTitle}
                >
                  </TouchableOpacity>
                    </>
                  )}
                </View>
              </View>
            </View>
          ))
        ) : (
          <Text style={{ color: isDark ? '#aaa' : '#888', fontSize: 16, textAlign: 'center', marginTop: 24 }}>
            No to-dos yet.
          </Text>
        )}
      </View>

      {/* Add Ward Round Modal */}
      {/* Add Ward Round Modal */}
      <Modal
        visible={wardRoundModal}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setWardRoundModal(false)}
      >
        <KeyboardAvoidingView
          style={{ flex: 1, backgroundColor: isDark ? '#181a20' : '#fff' }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.modalScrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={[styles.modalTitle, { color: isDark ? '#fff' : '#111', fontSize: 18, marginBottom: 6 }]}> 
              {`${firstName} ${lastName}`.trim() || 'Patient'} | Age: {age}{ageMode ? ` ${ageMode}` : ''} | Dx: {diagnosis || 'N/A'}
            </Text>
            <Text style={{ color: isDark ? '#90caf9' : '#1976d2', fontSize: 15, marginBottom: 10 }}>
              {(() => {
                if (!params.createdAt) return '';
                const admitDate = new Date(Number(params.createdAt));
                const now = new Date();
                const diff = Math.floor((now.getTime() - admitDate.getTime()) / (1000 * 60 * 60 * 24));
                return `Admitted: ${diff} day${diff === 1 ? '' : 's'} ago`;
              })()}
            </Text>
            <TextInput
              style={[ 
                styles.wardDoctorInput,
                { color: isDark ? '#fff' : '#111', borderColor: isDark ? '#444' : '#ccc', backgroundColor: isDark ? '#23272e' : '#fff' }
              ]}
              placeholder="Ward Doctor's Name"
              placeholderTextColor={isDark ? '#aaa' : '#888'}
              value={wardDoctor}
              onChangeText={setWardDoctor}
              autoCapitalize="words"
              returnKeyType="next"
            />
            {/* Today's Complaints input */}
            <TextInput
              style={[
                styles.wardDoctorInput,
                { color: isDark ? '#fff' : '#111', borderColor: isDark ? '#444' : '#ccc', backgroundColor: isDark ? '#23272e' : '#fff' }
              ]}
              placeholder="Today's Complaints"
              placeholderTextColor={isDark ? '#aaa' : '#888'}
              value={todaysComplaints}
              onChangeText={handleTodaysComplaintsChange}
              multiline
              numberOfLines={2}
              returnKeyType="next"
            />
            {/* Horizontal buttons below Today's Complaints */}
            <View style={{ flexDirection: 'row', justifyContent: 'flex-start', marginBottom: 10, marginTop: 4 }}>
              {['P', 'J', 'Cy', 'C', 'O', 'L', 'D'].map((label, idx) => (
                <TouchableOpacity
                  key={label}
                  style={{
                    backgroundColor: isDark ? '#2196F3' : '#e3f2fd',
                    borderRadius: 8,
                    paddingVertical: 6,
                    paddingHorizontal: 8,
                    marginRight: idx !== 6 ? 3 : 0,
                    alignItems: 'center',
                    minWidth: 26,
                    flexDirection: 'row',
                  }}
                  onPress={() => setShowPopup(label)}
                  activeOpacity={0.7}
                >
                  <Text style={{ color: isDark ? '#fff' : '#1976d2', fontWeight: 'bold', fontSize: 13 }}>{label}</Text>
                  <Text
                    style={{
                      fontSize: 10,
                      color: isDark ? '#fff' : '#1976d2',
                      marginLeft: 2,
                      lineHeight: 13,
                      position: 'relative',
                      top: -5,
                    }}
                  >
                    {buttonLevels[label] ? buttonLevels[label] : <Text style={{ fontSize: 9, color: '#888' }}>0</Text>}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Popup Modal for all buttons */}
            <Modal
              visible={!!showPopup}
              transparent
              animationType="fade"
              onRequestClose={() => setShowPopup(null)}
            >
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.2)' }}>
                <View style={{ backgroundColor: isDark ? '#23272e' : '#fff', borderRadius: 14, padding: 24, alignItems: 'center', minWidth: 180 }}>
                  <Text style={{ fontSize: 17, fontWeight: 'bold', color: isDark ? '#fff' : '#1976d2', marginBottom: 16 }}>Select {showPopup} value</Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
                    {['0', '+', '++', '+++'].map((p, i) => (
                      <TouchableOpacity
                        key={p}
                        style={{
                          backgroundColor: isDark ? '#2196F3' : '#e3f2fd',
                          borderRadius: 8,
                          paddingVertical: 10,
                          paddingHorizontal: 16,
                          marginHorizontal: i !== 3 ? 6 : 0,
                          alignItems: 'center',
                        }}
                        onPress={() => {
                          if (showPopup) {
                            setButtonLevels(prev => ({ ...prev, [showPopup]: p === '0' ? '' : p }));
                          }
                          setShowPopup(null);
                        }}
                        activeOpacity={0.7}
                      >
                        <Text style={{ color: isDark ? '#fff' : '#1976d2', fontWeight: 'bold', fontSize: 18 }}>{p}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TouchableOpacity
                    style={{ marginTop: 18 }}
                    onPress={() => setShowPopup(null)}
                  >
                    <Text style={{ color: isDark ? '#fff' : '#1976d2', fontSize: 15 }}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Modal>

            {/* On Examination input */}
            <TextInput
              style={[
                styles.wardDoctorInput,
                { color: isDark ? '#fff' : '#111', borderColor: isDark ? '#444' : '#ccc', backgroundColor: isDark ? '#23272e' : '#fff', marginTop: 2 }
              ]}
              placeholder="On Examination"
              placeholderTextColor={isDark ? '#aaa' : '#888'}
              value={onExamination}
              onChangeText={handleOnExaminationChange}
              multiline
              numberOfLines={3}
              returnKeyType="next"
            />

            {/* Vital Signs Section */}
            <View style={{ marginTop: 12, marginBottom: 8 }}>
              <Text style={{ color: isDark ? '#90caf9' : '#1976d2', fontWeight: 'bold', fontSize: 15, marginBottom: 6 }}>
                Vital Signs
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <TextInput
                  style={[
                    styles.wardDoctorInput,
                    {
                      flex: 1,
                      minWidth: 120,
                      marginRight: 8,
                      color: isDark ? '#fff' : '#111',
                      backgroundColor: isDark ? '#23272e' : '#fff',
                      borderColor: isDark ? '#444' : '#ccc',
                    },
                  ]}
                  placeholder="Blood Pressure (mmHg)"
                  placeholderTextColor={isDark ? '#aaa' : '#888'}
                  value={vitalBP}
                  onChangeText={setVitalBP}
                  keyboardType="default"
                  returnKeyType="next"
                />
                <TextInput
                  style={[
                    styles.wardDoctorInput,
                    {
                      flex: 1,
                      minWidth: 100,
                      marginRight: 8,
                      color: isDark ? '#fff' : '#111',
                      backgroundColor: isDark ? '#23272e' : '#fff',
                      borderColor: isDark ? '#444' : '#ccc',
                    },
                  ]}
                  placeholder="SPO2 (%)"
                  placeholderTextColor={isDark ? '#aaa' : '#888'}
                  value={vitalSPO2}
                  onChangeText={setVitalSPO2}
                  keyboardType="numeric"
                  returnKeyType="next"
                />
                <TextInput
                  style={[
                    styles.wardDoctorInput,
                    {
                      flex: 1,
                      minWidth: 120,
                      marginRight: 8,
                      color: isDark ? '#fff' : '#111',
                      backgroundColor: isDark ? '#23272e' : '#fff',
                      borderColor: isDark ? '#444' : '#ccc',
                    },
                  ]}
                  placeholder="Respiratory Rate (/min)"
                  placeholderTextColor={isDark ? '#aaa' : '#888'}
                  value={vitalRR}
                  onChangeText={setVitalRR}
                  keyboardType="numeric"
                  returnKeyType="next"
                />
                <TextInput
                  style={[
                    styles.wardDoctorInput,
                    {
                      flex: 1,
                      minWidth: 120,
                      marginRight: 8,
                      color: isDark ? '#fff' : '#111',
                      backgroundColor: isDark ? '#23272e' : '#fff',
                      borderColor: isDark ? '#444' : '#ccc',
                    },
                  ]}
                  placeholder="Pulse Rate (/min)"
                  placeholderTextColor={isDark ? '#aaa' : '#888'}
                  value={vitalPulse}
                  onChangeText={setVitalPulse}
                  keyboardType="numeric"
                  returnKeyType="next"
                />
                <TextInput
                  style={[
                    styles.wardDoctorInput,
                    {
                      flex: 1,
                      minWidth: 120,
                      color: isDark ? '#fff' : '#111',
                      backgroundColor: isDark ? '#23272e' : '#fff',
                      borderColor: isDark ? '#444' : '#ccc',
                    },
                  ]}
                  placeholder="Temperature (°C)"
                  placeholderTextColor={isDark ? '#aaa' : '#888'}
                  value={vitalTemp}
                  onChangeText={setVitalTemp}
                  keyboardType="numeric"
                  returnKeyType="done"
                />
              </View>
            </View>
            <TextInput
              style={[
                styles.wardDoctorInput,
                { color: isDark ? '#fff' : '#111', borderColor: isDark ? '#444' : '#ccc', backgroundColor: isDark ? '#23272e' : '#fff', marginTop: 2 }
              ]}
              placeholder="Systemic Examination"
              placeholderTextColor={isDark ? '#aaa' : '#888'}
              value={systemicExamination}
              onChangeText={handleSystemicExaminationChange}
              multiline
              numberOfLines={3}
              returnKeyType="next"
            />
            <TextInput
              style={[ 
                styles.wardRoundInput,
                { color: isDark ? '#fff' : '#111', borderColor: isDark ? '#444' : '#ccc', backgroundColor: isDark ? '#23272e' : '#fff' }
              ]}
              placeholder="Type ward round notes here..."
              placeholderTextColor={isDark ? '#aaa' : '#888'}
              value={wardRoundText}
              onChangeText={handleWardRoundTextChange}
              multiline
              textAlignVertical="top"
              numberOfLines={10}
            />

            {/* Attach File button for ward round */}
            <TouchableOpacity
              style={{
                backgroundColor: isDark ? '#2196F3' : '#e3f2fd',
                borderRadius: 8,
                paddingVertical: 12,
                paddingHorizontal: 20,
                alignItems: 'center',
                marginBottom: 10,
                alignSelf: 'flex-start',
                flexDirection: 'row',
                gap: 8,
                marginTop: 6,
              }}
              onPress={() => {
                setShowAttachModal(true);
                setPendingAttachmentForWardRound(true);
              }}
            >
              <Ionicons name="attach" size={20} color={isDark ? '#fff' : '#1976d2'} style={{ marginRight: 6 }} />
              <Text style={{ color: isDark ? '#fff' : '#1976d2', fontWeight: 'bold', fontSize: 15 }}>
                Attach File
              </Text>
              {wardRoundAttachments.length > 0 && (
                <Text style={{ color: isDark ? '#fff' : '#1976d2', fontSize: 13, marginLeft: 8 }}>
                  ({wardRoundAttachments.length})
                </Text>
              )}
            </TouchableOpacity>
            {wardRoundAttachments.length > 0 && (
              <View style={{ marginVertical: 8 }}>
                {wardRoundAttachments.map((attachment: any, idx: number) => (
                  <View key={idx} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 }}>
                    <Text style={{ color: isDark ? '#aaa' : '#666', fontSize: 12 }}>
                      {idx + 1}. {attachment.name}
                    </Text>
                    <TouchableOpacity onPress={() => setWardRoundAttachments(wardRoundAttachments.filter((_: any, i: number) => i !== idx))}>
                      <Ionicons name="close-circle" size={18} color="#ff6b6b" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
            {/* Add To Do Button for Ward Round */}
            <TouchableOpacity
              style={{
                backgroundColor: isDark ? '#388e3c' : '#4caf50',
                borderRadius: 8,
                paddingVertical: 12,
                alignItems: 'center',
                marginTop: 10,
                marginBottom: 10,
                width: '48%',
                alignSelf: 'flex-start'
              }}
              onPress={() => {
                // Open To Do modal for temp todos (ward round context)
                setShowToDoModal(true);
              }}
            >
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Add To Do</Text>
            </TouchableOpacity>
            {/* Display temp todos beneath Add To Do button until saved */}
            {tempTodos.length > 0 && (
              <View style={{ marginBottom: 12, width: '100%' }}>
                <Text style={{ color: isDark ? '#90caf9' : '#1976d2', fontWeight: 'bold', fontSize: 15, marginBottom: 6 }}>
                  To Dos (pending save):
                </Text>
                {tempTodos.map((todo, idx) => (
                  <View key={idx} style={{ backgroundColor: isDark ? '#23272e' : '#e3f2fd', borderRadius: 8, padding: 10, marginBottom: 6 }}>
                    <Text style={{ color: isDark ? '#fff' : '#1976d2', fontWeight: 'bold', fontSize: 14 }}>{todo.type}: {todo.title}</Text>
                    {todo.details ? (
                      <Text style={{ color: isDark ? '#aaa' : '#333', fontSize: 13, marginTop: 2 }}>{todo.details}</Text>
                    ) : null}
                  </View>
                ))}
              </View>
            )}
            {/* Save and Cancel Buttons */}
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: isDark ? '#2196F3' : '#0a7ea4', marginTop: 16 }]}
              onPress={handleSaveWardRound}
              disabled={!wardRoundText}
            >
              <Text style={styles.actionButtonText}>Save</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: '#888', marginTop: 8 }]}
              onPress={() => {
                setWardRoundModal(false);
                setTempTodos([]);
              }}
            >
              <Text style={styles.actionButtonText}>Cancel</Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* To Do Modal */}
      <Modal
        visible={showToDoModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowToDoModal(false)}
      >
        <View style={[styles.todoModalOverlay, { paddingHorizontal: 0 }]}>
          <View
            style={[
              styles.todoModalContainer,
              {
                backgroundColor: isDark ? '#23272e' : '#fff',
                borderRadius: 24,
                padding: 0,
                width: '96%',
                maxWidth: 420,
                shadowColor: isDark ? '#000' : '#2196F3',
                shadowOpacity: 0.18,
                shadowRadius: 16,
                shadowOffset: { width: 0, height: 8 },
                elevation: 12,
              },
            ]}
          >
            <View
              style={{
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                backgroundColor: isDark ? '#181a20' : '#e3f2fd',
                paddingVertical: 24,
                paddingHorizontal: 28,
                alignItems: 'center',
                borderBottomWidth: 1,
                borderColor: isDark ? '#222' : '#e3f2fd',
              }}
            >
              <Ionicons name="clipboard-outline" size={36} color={isDark ? '#2196F3' : '#1976d2'} style={{ marginBottom: 8 }} />
              <Text style={{ fontSize: 22, fontWeight: 'bold', color: isDark ? '#fff' : '#1976d2', marginBottom: 2 }}>
                Add To Do
              </Text>
              <Text style={{ color: isDark ? '#aaa' : '#1976d2', fontSize: 15 }}>
                Assign a task for this patient
              </Text>
            </View>
            <View style={{ paddingHorizontal: 24, paddingTop: 18, paddingBottom: 12 }}>
              {/* Dropdown */}
              <TouchableOpacity
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  borderWidth: 1.5,
                  borderRadius: 10,
                  paddingVertical: 14,
                  paddingHorizontal: 16,
                  marginBottom: 8,
                  borderColor: isDark ? '#2196F3' : '#0a7ea4',
                  backgroundColor: isDark ? '#181a20' : '#f2f2f2',
                  justifyContent: 'space-between',
                }}
                onPress={() => setToDoDropdownOpen(!toDoDropdownOpen)}
                activeOpacity={0.85}
              >
                <Text style={{ color: isDark ? '#fff' : '#111', fontSize: 16 }}>
                  {toDoType ? toDoType : 'Select Type'}
                </Text>
                <Ionicons
                  name={toDoDropdownOpen ? 'chevron-up' : 'chevron-down'}
                  size={22}
                  color={isDark ? '#2196F3' : '#0a7ea4'}
                  style={{ marginLeft: 8 }}
                />
              </TouchableOpacity>
              {toDoDropdownOpen && (
                <View
                  style={{
                    borderWidth: 1,
                    borderColor: isDark ? '#2196F3' : '#0a7ea4',
                    borderRadius: 10,
                    marginTop: 2,
                    marginBottom: 12,
                    backgroundColor: isDark ? '#23272e' : '#fff',
                    overflow: 'hidden',
                  }}
                >
                  {['LAB', 'IMAGING', 'Comments'].map(option => (
                    <TouchableOpacity
                      key={option}
                      style={{
                        paddingVertical: 14,
                        paddingHorizontal: 16,
                        borderBottomWidth: option !== 'Comments' ? 1 : 0,
                        borderBottomColor: isDark ? '#333' : '#eee',
                        backgroundColor:
                          toDoType === option
                            ? isDark
                              ? '#2196F3'
                              : '#e3f2fd'
                            : 'transparent',
                      }}
                      onPress={() => {
                        setToDoType(option);
                        setToDoDropdownOpen(false);
                      }}
                    >
                      <Text
                        style={{
                          color: isDark
                            ? toDoType === option
                              ? '#fff'
                              : '#90caf9'
                            : toDoType === option
                            ? '#1976d2'
                            : '#111',
                          fontWeight: toDoType === option ? 'bold' : 'normal',
                          fontSize: 16,
                        }}
                      >
                        {option}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              {/* Title input */}
              <TextInput
                style={{
                  borderWidth: 1,
                  borderRadius: 10,
                  padding: 14,
                  fontSize: 16,
                  marginTop: 8,
                  marginBottom: 10,
                  color: isDark ? '#fff' : '#111',
                  borderColor: isDark ? '#2196F3' : '#0a7ea4',
                  backgroundColor: isDark ? '#23272e' : '#fff',
                }}
                placeholder="Title"
                placeholderTextColor={isDark ? '#aaa' : '#888'}
                value={toDoTitle}
                onChangeText={setToDoTitle}
              />
              {/* Details input */}
              <TextInput
                style={{
                  borderWidth: 1,
                  borderRadius: 10,
                  padding: 14,
                  fontSize: 16,
                  minHeight: 90,
                  marginBottom: 10,
                  color: isDark ? '#fff' : '#111',
                  borderColor: isDark ? '#2196F3' : '#0a7ea4',
                  backgroundColor: isDark ? '#23272e' : '#fff',
                }}
                placeholder="Details"
                placeholderTextColor={isDark ? '#aaa' : '#888'}
                multiline
                numberOfLines={4}
                value={toDoDetails}
                onChangeText={setToDoDetails}
              />
              {/* Save and Cancel Buttons */}
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 }}>
                <TouchableOpacity
                  style={{
                    backgroundColor: '#e53935',
                    paddingVertical: 12,
                    paddingHorizontal: 28,
                    borderRadius: 8,
                    marginRight: 10,
                  }}
                  onPress={() => setShowToDoModal(false)}
                >
                  <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{
                    backgroundColor: '#43a047',
                    paddingVertical: 12,
                    paddingHorizontal: 28,
                    borderRadius: 8,
                  }}
                  onPress={() => {
                    // If ward round modal is open, add to tempTodos, else add to main todos
                    if (wardRoundModal) {
                      handleAddTempToDo();
                    } else {
                      handleAddMainTodo();
                    }
                  }}
                  disabled={!toDoType || !toDoTitle}
                >
                  <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Complete To Do Modal */}
      <Modal
        visible={showCompleteModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowCompleteModal(false)}
      >
        <View style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.4)',
          justifyContent: 'center',
          alignItems: 'center'
        }}>
          <View style={{
            width: '92%',
            maxWidth: 420,
            backgroundColor: isDark ? '#23272e' : '#fff',
            borderRadius: 20,
            padding: 24,
            elevation: 10,
          }}>
            <Text style={{
              fontSize: 20,
              fontWeight: 'bold',
              color: isDark ? '#fff' : '#1976d2',
              marginBottom: 16,
              alignSelf: 'center'
            }}>
              Complete To Do
            </Text>
            {/* Numbered toggle */}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
              <TouchableOpacity
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  borderWidth: 2,
                  borderColor: isDark ? '#2196F3' : '#0a7ea4',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: 10,
                  backgroundColor: completeNumbered ? (isDark ? '#2196F3' : '#0a7ea4') : 'transparent',
                }}
                onPress={() => setCompleteNumbered(!completeNumbered)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: completeNumbered }}
              >
                {completeNumbered && (
                  <Ionicons name="checkmark" size={18} color="#fff" />
                )}
              </TouchableOpacity>
              <Text style={{ color: isDark ? '#fff' : '#111', fontSize:  16 }}>
                Number each line
              </Text>
            </View>
            {/* Results input */}
            <TextInput
              style={{
                borderWidth: 1,
                borderRadius: 10,
                padding: 14,
                fontSize: 16,
                minHeight: 90,
                marginBottom: 14,
                color: isDark ? '#fff' : '#111',
                borderColor: isDark ? '#2196F3' : '#0a7ea4',
                backgroundColor: isDark ? '#23272e' : '#fff',
              }}
              placeholder="Write results here..."
              placeholderTextColor={isDark ? '#aaa' : '#888'}
              value={completeText}
              onChangeText={handleCompleteTextChange}
              multiline
              numberOfLines={6}
              textAlignVertical="top"
            />
            {/* Attach file button */}
            <TouchableOpacity
              style={{
                backgroundColor: '#888',
                borderRadius: 8,
                paddingVertical: 12,
                paddingHorizontal: 20,
                alignItems: 'center',
                marginBottom: 14,
                alignSelf: 'flex-start',
                flexDirection: 'row',
                gap: 8,
              }}
              onPress={handleAttachFile}
            >
              <Ionicons name="clipboard-outline" size={20} color="#fff" style={{ marginRight: 6 }} />
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 15 }}>
                {attachedFile ? `Attached: ${attachedFile.name}` : 'Attach File'}
              </Text>
            </TouchableOpacity>
            {/* Submit and Cancel buttons */}
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 }}>
              <TouchableOpacity
               
                style={{
                  backgroundColor: '#e53935',
                  paddingVertical: 12,
                  paddingHorizontal: 28,
                  borderRadius: 8,
                  marginRight: 10,
                }}
                onPress={() => setShowCompleteModal(false)}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{
                  backgroundColor: '#43a047',
                  paddingVertical: 12,
                  paddingHorizontal: 28,
                  borderRadius: 8,
                }}
                onPress={handleSubmitComplete}
                disabled={!completeText}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Submit</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Attach File Modal */}
      <Modal
        visible={showAttachModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowAttachModal(false)}
      >
        <View style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.4)',
          justifyContent: 'center',
          alignItems: 'center'
        }}>
          <View style={{
            width: 320,
            backgroundColor: isDark ? '#23272e' : '#fff',
            borderRadius: 18,
            padding: 24,
            alignItems: 'stretch',
            elevation: 10,
          }}>
            <Text style={{
              fontSize: 18,
              fontWeight: 'bold',
              color: isDark ? '#fff' : '#1976d2',
              marginBottom: 18,
              alignSelf: 'center'
            }}>
              Attach File
            </Text>
            <TouchableOpacity
              style={{
                backgroundColor: isDark ? '#2196F3' : '#0a7ea4',
                borderRadius: 8,
                paddingVertical: 14,
                alignItems: 'center',
                marginBottom: 12,
              }}
              onPress={handleTakePhoto}
            >
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Take Photo</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{
                backgroundColor: isDark ? '#388e3c' : '#4caf50',
                borderRadius: 8,
                paddingVertical: 14,
                alignItems: 'center',
                marginBottom: 12,
              }}
              onPress={handleChooseFromGallery}
            >
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Choose from Gallery</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{
                backgroundColor: '#e53935',
                borderRadius: 8,
                paddingVertical: 14,
                alignItems: 'center',
                marginBottom: 0,
              }}
              onPress={() => setShowAttachModal(false)}
            >
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Edit To Do Modal */}
      <Modal
        visible={showEditTodoModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowEditTodoModal(false)}
      >
        <View style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.4)',
          justifyContent: 'center',
          alignItems: 'center'
        }}>
          <View style={{
            width: '92%',
            maxWidth: 420,
            backgroundColor: isDark ? '#23272e' : '#fff',
            borderRadius: 20,
            padding: 24,
            elevation: 10,
          }}>
            <Text style={{
              fontSize: 20,
              fontWeight: 'bold',
              color: isDark ? '#fff' : '#1976d2',
              marginBottom: 16,
              alignSelf: 'center'
            }}>
              Edit To Do
            </Text>
            {/* Dropdown for type */}
            <TouchableOpacity
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                borderWidth: 1.5,
                borderRadius: 10,
                paddingVertical: 14,
                paddingHorizontal: 16,
                marginBottom: 8,
                borderColor: isDark ? '#2196F3' : '#0a7ea4',
                backgroundColor: isDark ? '#181a20' : '#f2f2f2',
                justifyContent: 'space-between',
              }}
              onPress={() => setEditTodoDropdownOpen(!editTodoDropdownOpen)}
              activeOpacity={0.85}
            >
              <Text style={{ color: isDark ? '#fff' : '#111', fontSize: 16 }}>
                {editTodoType ? editTodoType : 'Select Type'}
              </Text>
              <Ionicons
                name={editTodoDropdownOpen ? 'chevron-up' : 'chevron-down'}
                size={22}
                color={isDark ? '#2196F3' : '#0a7ea4'}
                style={{ marginLeft: 8 }}
              />
            </TouchableOpacity>
            {editTodoDropdownOpen && (
              <View
                style={{
                  borderWidth: 1,
                  borderColor: isDark ? '#2196F3' : '#0a7ea4',
                  borderRadius: 10,
                  marginTop: 2,
                  marginBottom: 12,
                  backgroundColor: isDark ? '#23272e' : '#fff',
                  overflow: 'hidden',
                }}
              >
                {['LAB', 'IMAGING', 'Comments'].map(option => (
                  <TouchableOpacity
                    key={option}
                    style={{
                      paddingVertical: 14,
                      paddingHorizontal: 16,
                      borderBottomWidth: option !== 'Comments' ? 1 : 0,
                      borderBottomColor: isDark ? '#333' : '#eee',
                      backgroundColor:
                        editTodoType === option
                          ? isDark
                            ? '#2196F3'
                            : '#e3f2fd'
                          : 'transparent',
                    }}
                    onPress={() => {
                      setEditTodoType(option);
                      setEditTodoDropdownOpen(false);
                    }}
                  >
                    <Text
                      style={{
                        color: isDark
                          ? editTodoType === option
                            ? '#fff'
                            : '#90caf9'
                          : editTodoType === option
                          ? '#1976d2'
                          : '#111',
                        fontWeight: editTodoType === option ? 'bold' : 'normal',
                        fontSize: 16,
                      }}
                    >
                      {option}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {/* Title input */}
            <TextInput
              style={{
                borderWidth: 1,
                borderRadius: 10,
                padding: 14,
                fontSize: 16,
                marginTop: 8,
                marginBottom: 10,
                color: isDark ? '#fff' : '#111',
                borderColor: isDark ? '#2196F3' : '#0a7ea4',
                backgroundColor: isDark ? '#23272e' : '#fff',
              }}
              placeholder="Title"
              placeholderTextColor={isDark ? '#aaa' : '#888'}
              value={editTodoTitle}
              onChangeText={setEditTodoTitle}
            />
            {/* Details input */}
            <TextInput
              style={{
                borderWidth: 1,
                borderRadius: 10,
                padding: 14,
                fontSize: 16,
                minHeight: 90,
                marginBottom: 10,
                color: isDark ? '#fff' : '#111',
                borderColor: isDark ? '#2196F3' : '#0a7ea4',
                backgroundColor: isDark ? '#23272e' : '#fff',
              }}
              placeholder="Details"
              placeholderTextColor={isDark ? '#aaa' : '#888'}
              multiline
              numberOfLines={4}
              value={editTodoDetails}
              onChangeText={setEditTodoDetails}
            />
            {/* Save and Cancel Buttons */}
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 }}>
              <TouchableOpacity
                style={{
                  backgroundColor: '#e53935',
                  paddingVertical: 12,
                  paddingHorizontal: 28,
                  borderRadius: 8,
                  marginRight: 10,
                }}
                onPress={() => setShowEditTodoModal(false)}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{
                  backgroundColor: '#43a047',
                  paddingVertical: 12,
                  paddingHorizontal: 28,
                  borderRadius: 8,
                }}
                onPress={handleSaveEditTodo}
                disabled={!editTodoType || !editTodoTitle}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Delete To Do Confirmation Modal */}
      <Modal
        visible={showDeleteTodoModal}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setShowDeleteTodoModal(false)}
      >
        <View style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.4)',
          justifyContent: 'center',
          alignItems: 'center'
        }}>
          <View style={{
            width: 320,
            backgroundColor: isDark ? '#23272e' : '#fff',
            borderRadius: 18,
            padding: 24,
            alignItems: 'center',
            elevation: 10,
          }}>
            <Ionicons name="warning-outline" size={48} color={isDark ? '#ffb4b4' : '#d32f2f'} style={{ marginBottom: 12 }} />
            <Text style={{ fontSize: 20, fontWeight: 'bold', color: isDark ? '#fff' : '#d32f2f', marginBottom: 10, textAlign: 'center' }}>
              Delete To Do?
            </Text>
            <Text style={{ color: isDark ? '#fff' : '#333', fontSize: 16, marginBottom: 24, textAlign: 'center' }}>
              Are you sure you want to delete this To Do item? This action cannot be undone.
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
              <TouchableOpacity
                style={{
                  backgroundColor: '#e53935',
                  paddingVertical: 10,
                  paddingHorizontal: 24,
                  borderRadius: 8,
                  marginRight: 12,
                }}
                onPress={confirmDeleteTodo}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Delete</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{
                  backgroundColor: isDark ? '#444' : '#ccc',
                  paddingVertical: 10,
                  paddingHorizontal: 24,
                  borderRadius: 8,
                }}
                onPress={() => setShowDeleteTodoModal(false)}
              >
                <Text style={{ color: isDark ? '#fff' : '#222', fontWeight: 'bold', fontSize: 16 }}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Revert To Do Confirmation Modal */}
      <Modal
        visible={showRevertTodoModal}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setShowRevertTodoModal(false)}
      >
        <View style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.4)',
          justifyContent: 'center',
          alignItems: 'center'
        }}>
          <View style={{
            width: 320,
            backgroundColor: isDark ? '#23272e' : '#fff',
            borderRadius: 18,
            padding: 24,
            alignItems: 'center',
            elevation: 10,
          }}>
            <Ionicons name="warning-outline" size={48} color={isDark ? '#ffe082' : '#ffb300'} style={{ marginBottom: 12 }} />
            <Text style={{ fontSize: 20, fontWeight: 'bold', color: isDark ? '#fff' : '#ff9800', marginBottom: 10, textAlign: 'center' }}>
              Revert To Do?
            </Text>
            <Text style={{ color: isDark ? '#fff' : '#333', fontSize: 16, marginBottom: 24, textAlign: 'center' }}>
              Are you sure you want to mark this To Do as not completed?
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
              <TouchableOpacity
                style={{
                  backgroundColor: isDark ? '#ffb300' : '#ff9800',
                  paddingVertical: 10,
                  paddingHorizontal: 24,
                  borderRadius: 8,
                  marginRight: 12,
                }}
                onPress={confirmRevertTodo}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Revert</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{
                  backgroundColor: isDark ? '#444' : '#ccc',
                  paddingVertical: 10,
                  paddingHorizontal: 24,
                  borderRadius: 8,
                }}
                onPress={() => setShowRevertTodoModal(false)}
              >
                <Text style={{ color: isDark ? '#fff' : '#222', fontWeight: 'bold', fontSize: 16 }}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* View To Do Modal */}
      <Modal
        visible={showViewTodoModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowViewTodoModal(false)}
      >
        <View style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.4)',
          justifyContent: 'center',
          alignItems: 'center'
        }}>
          <View style={{
            width: '92%',
            maxWidth: 420,
            backgroundColor: isDark ? '#23272e' : '#fff',
            borderRadius: 20,
            padding: 24,
            elevation: 10,
          }}>
            <Text style={{
              fontSize: 20,
              fontWeight: 'bold',
              color: isDark ? '#fff' : '#1976d2',
              marginBottom: 16,
              alignSelf: 'center'
            }}>
              To Do Result
            </Text>
            {viewTodoIdx !== null && patientData?.todos?.[viewTodoIdx] && (
              <>
                <Text style={{ color: isDark ? '#fff' : '#111', fontWeight: 'bold', fontSize: 16, marginBottom: 4 }}>
                  {patientData.todos[viewTodoIdx].title}
                </Text>
                <Text style={{ color: isDark ? '#90caf9' : '#1976d2', fontSize: 14, marginBottom: 8 }}>
                  {patientData.todos[viewTodoIdx].type}
                </Text>
                {patientData.todos[viewTodoIdx].details ? (
                  <Text style={{ color: isDark ? '#ccc' : '#444', fontSize: 15, marginBottom: 8 }}>
                    {patientData.todos[viewTodoIdx].details}
                  </Text>
                ) : null}
                <Text style={{ color: isDark ? '#aaa' : '#888', fontSize: 13, marginBottom: 10 }}>
                  Created: {new Date(patientData.todos[viewTodoIdx].createdAt).toLocaleString()}
                </Text>
                {patientData.todos[viewTodoIdx].completed && (
                  <>
                    <Text style={{ color: isDark ? '#43a047' : '#388e3c', fontWeight: 'bold', fontSize: 14, marginTop: 2 }}>
                      Result:
                    </Text>
                    <Text style={{ color: isDark ? '#fff' : '#222', fontSize: 14, marginBottom: 2 }}>
                      {patientData.todos[viewTodoIdx].result}
                    </Text>
                    {patientData.todos[viewTodoIdx].attachedFile && patientData.todos[viewTodoIdx].attachedFile.uri && (
                      <TouchableOpacity
                        onPress={() => openAttachment(patientData.todos[viewTodoIdx].attachedFile.uri, patientData.todos[viewTodoIdx].attachedFile.name)}
                        style={{
                          marginTop: 10,
                          alignSelf: 'flex-start',
                          backgroundColor: isDark ? '#181a20' : '#e3f2fd',
                          borderRadius: 8,
                          padding: 8,
                          flexDirection: 'row',
                          alignItems: 'center',
                        }}
                      >
                        <Ionicons
                          name={isLikelyImageUri(patientData.todos[viewTodoIdx].attachedFile.uri) ? 'image-outline' : 'document-text-outline'}
                          size={18}
                          color={isDark ? '#2196F3' : '#1976d2'}
                          style={{ marginRight: 6 }}
                        />
                        <Text style={{ color: isDark ? '#2196F3' : '#1976d2', fontWeight: 'bold', fontSize: 14 }}>
                          View Attached File
                        </Text>
                      </TouchableOpacity>
                    )}
                  </>
                )}
              </>
            )}
            <TouchableOpacity
              style={{
                backgroundColor: '#888',
                borderRadius: 8,
                paddingVertical: 12,
                paddingHorizontal: 28,
                alignItems: 'center',
                marginTop: 18,
                alignSelf: 'flex-end'
              }}
              onPress={() => setShowViewTodoModal(false)}
            >
              <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Full Screen Image Viewer Modal */}
      <Modal
        visible={showImageViewer}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setShowImageViewer(false)}
      >
        <View style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.95)',
          justifyContent: 'center',
          alignItems: 'center'
        }}>
          {imageViewerUri && (
            <TouchableOpacity
              style={{ flex: 1, width: '100%', justifyContent: 'center', alignItems: 'center' }}
              activeOpacity={1}
              onPress={() => setShowImageViewer(false)}
            >
              <View style={{ position: 'absolute', top: 40, right: 24, zIndex: 2 }}>
                <Ionicons name="close-circle" size={40} color="#fff" />
              </View>
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', width: '100%' }}>
                <Animated.View
                  {...panResponder.panHandlers}
                  style={{
                    transform: [
                      { scale: scale },
                      { translateX: pan.x },
                      { translateY: pan.y }
                    ],
                    width: '100%',
                    height: '100%',
                    justifyContent: 'center',
                    alignItems: 'center'
                  }}
                >
                  <Image
                    source={{ uri: imageViewerUri }}
                    style={{
                      width: Dimensions.get('window').width,
                      height: Dimensions.get('window').height * 0.9,
                      borderRadius: 12,
                      resizeMode: 'contain',
                      backgroundColor: '#222'
                    }}
                  />
                </Animated.View>
              </View>
            </TouchableOpacity>
          )}
        </View>
      </Modal>

      {/* Attachment Viewer (documents / non-images) */}
      <Modal
        visible={showAttachmentViewer}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setShowAttachmentViewer(false)}
      >
        <View style={{ flex: 1, backgroundColor: isDark ? '#181a20' : '#fff' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 14, paddingBottom: 10 }}>
            <Text style={{ color: isDark ? '#fff' : '#1976d2', fontWeight: 'bold', fontSize: 16, flex: 1 }} numberOfLines={1}>
              {attachmentViewerName || 'Attachment'}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              {attachmentViewerUri && (
                <TouchableOpacity
                  onPress={async () => {
                    try {
                      await Sharing.shareAsync(attachmentViewerUri);
                    } catch {
                      alert('Could not open attachment.');
                    }
                  }}
                  style={{ paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8, backgroundColor: isDark ? '#23272e' : '#e3f2fd' }}
                >
                  <Text style={{ color: isDark ? '#90caf9' : '#1976d2', fontWeight: 'bold' }}>Open</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={() => setShowAttachmentViewer(false)} style={{ padding: 6 }}>
                <Ionicons name="close-circle" size={34} color={isDark ? '#fff' : '#1976d2'} />
              </TouchableOpacity>
            </View>
          </View>

          {attachmentViewerUri ? (
            <View style={{ flex: 1 }}>
              {/^(https?:\/\/)/i.test(attachmentViewerUri) || /\.pdf(\?|#|$)/i.test(attachmentViewerUri) ? (
                <WebView source={{ uri: attachmentViewerUri }} style={{ flex: 1, backgroundColor: isDark ? '#181a20' : '#fff' }} />
              ) : (
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 18 }}>
                  <Ionicons name="document-text-outline" size={48} color={isDark ? '#90caf9' : '#1976d2'} style={{ marginBottom: 10 }} />
                  <Text style={{ color: isDark ? '#fff' : '#222', fontSize: 16, fontWeight: 'bold', textAlign: 'center', marginBottom: 8 }}>
                    Preview not available
                  </Text>
                  <Text style={{ color: isDark ? '#aaa' : '#666', fontSize: 14, textAlign: 'center' }}>
                    Tap Open to view this attachment in a compatible app.
                  </Text>
                </View>
              )}
            </View>
          ) : null}
        </View>
      </Modal>

      {/* View Ward Rounds Modal */}
      <Modal
        visible={showWardRoundsModal}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setShowWardRoundsModal(false)}
      >
        <View style={{
          flex: 1,
          backgroundColor: isDark ? '#23272e' : '#fff',
          padding: 0,
        }}>
          <View style={{
            flex: 1,
            backgroundColor: isDark ? '#23272e' : '#fff',
            borderRadius: 0,
            padding: 0,
            elevation: 0,
            maxWidth: '100%',
            width: '100%',
            maxHeight: '100%',
          }}>
            <Text style={{
              fontSize: 22,
              fontWeight: 'bold',
              color: isDark ? '#fff' : '#1976d2',
              marginBottom: 16,
              alignSelf: 'center'
            }}>
              Ward Round Sessions
            </Text>
            <ScrollView>
              {patientData?.wardRounds && patientData.wardRounds.length > 0 ? (
                (patientData.wardRounds as Array<any>).map((wr: any, idx: number) => {
                  const isSelected = selectedWardRounds.includes(idx);
                  return (
                  <TouchableOpacity
                    key={wr.createdAt || idx}
                    activeOpacity={0.85}
                    onLongPress={() => toggleWardRoundSelection(idx)}
                    style={{
                      marginBottom: 18,
                      padding: 14,
                      borderRadius: 12,
                      backgroundColor: isSelected ? (isDark ? '#0d47a1' : '#bbdefb') : (isDark ? '#181a20' : '#f7fafd'),
                      borderLeftWidth: 4,
                      borderLeftColor: isSelected ? (isDark ? '#fff' : '#1976d2') : (isDark ? '#2196F3' : '#1976d2'),
                      borderWidth: isSelected ? 2 : 0,
                      borderColor: isSelected ? (isDark ? '#fff' : '#1976d2') : 'transparent',
                      position: 'relative',
                    }}
                  >
                    {isSelected && (
                      <Ionicons
                        name="checkmark-circle"
                        size={28}
                        color={isDark ? '#fff' : '#1976d2'}
                        style={{ position: 'absolute', top: 8, right: 8, zIndex: 2 }}
                      />
                    )}
                    {/* Patient Info for this ward round */}
                    <Text style={{ color: isDark ? '#fff' : '#1976d2', fontWeight: 'bold', fontSize: 15, marginBottom: 2 }}>
                      Name: {firstName} {lastName}
                    </Text>
                    <Text style={{ color: isDark ? '#fff' : '#1976d2', fontSize: 15, marginBottom: 2 }}>
                      Age: {age} {ageMode}
                    </Text>
                    <Text style={{ color: isDark ? '#fff' : '#1976d2', fontSize: 15, marginBottom: 2 }}>
                      Sex: {sex}
                    </Text>
                    <Text style={{ color: isDark ? '#fff' : '#1976d2', fontSize: 15, marginBottom: 2 }}>
                      Diagnosis: {diagnosis}
                    </Text>
                    <Text style={{ color: isDark ? '#fff' : '#1976d2', fontSize: 15, marginBottom: 8 }}>
                      {(() => {
                        let dateOfAdmission = '';
                        if (params.dateOfAdmission) {
                          dateOfAdmission = Array.isArray(params.dateOfAdmission) ? params.dateOfAdmission[0] : params.dateOfAdmission;
                        } else if (patientData && patientData.dateOfAdmission) {
                          dateOfAdmission = patientData.dateOfAdmission;
                        }
                        let daysInWard = '';
                        let formattedDate = '';
                        if (dateOfAdmission) {
                          const d = new Date(dateOfAdmission);
                          const now = new Date();
                          formattedDate = `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth()+1).toString().padStart(2, '0')}/${d.getFullYear().toString().slice(-2)}`;
                          const diff = Math.floor((now.getTime() - d.setHours(0,0,0,0)) / (1000*60*60*24)) + 1;
                          daysInWard = diff > 0 ? diff.toString() : '1';
                        }
                        return `Admitted: ${dateOfAdmission ? `${formattedDate} (${daysInWard} day${daysInWard === '1' ? '' : 's'})` : '—'}`;
                      })()}
                    </Text>
                    {/* Patient Summary */}
                    {patientData?.summary ? (
                      <View style={{ backgroundColor: isDark ? '#23272e' : '#e3f2fd', borderRadius: 8, padding: 10, marginBottom: 12, marginTop: 8 }}>
                        <Text style={{ color: isDark ? '#90caf9' : '#1976d2', fontWeight: 'bold', fontSize: 14, marginBottom: 4 }}>
                          Summary
                        </Text>
                        <Text style={{ color: isDark ? '#fff' : '#222', fontSize: 14, lineHeight: 20 }}>
                          {patientData.summary}
                        </Text>
                      </View>
                    ) : (
                      <Text style={{ color: isDark ? '#aaa' : '#999', fontSize: 13, fontStyle: 'italic', marginBottom: 12, marginTop: 8 }}>
                        No summary available
                      </Text>
                    )}
                    {/* Ward round content restored below */}
                    <Text style={{ color: isDark ? '#90caf9' : '#1976d2', fontWeight: 'bold', fontSize: 17, marginBottom: 2 }}>
                      {idx + 1}. Ward Round by {wr.doctor || 'Unknown'} ({new Date(wr.createdAt).toLocaleString()})
                    </Text>
                    {wr.complaints ? (
                      <>
                        <Text style={{ color: isDark ? '#ffb300' : '#ff9800', fontWeight: 'bold', fontSize: 15, marginBottom: 2, marginTop: 8 }}>
                          Complaints
                        </Text>
                        <Text style={{ color: isDark ? '#ffb300' : '#ff9800', fontSize: 15, marginBottom: 4, marginTop: 2 }}>
                          {wr.complaints}
                        </Text>
                      </>
                    ) : null}
                    {wr.buttonLevels && typeof wr.buttonLevels === 'object' && (
                      <>
                        <Text style={{ color: isDark ? '#90caf9' : '#1976d2', fontWeight: 'bold', fontSize: 15, marginBottom: 2, marginTop: 8 }}>
                          General Signs
                        </Text>
                        <View style={{ flexDirection: 'row', marginBottom: 6, marginTop: 2 }}>
                          {['P', 'J', 'Cy', 'C', 'O', 'L', 'D'].map((label, idx) => {
                            const value = wr.buttonLevels[label];
                            return (
                              <View
                                key={label}
                                style={{
                                  backgroundColor: isDark ? '#2196F3' : '#e3f2fd',
                                  borderRadius: 10,
                                  paddingVertical: 8,
                                  paddingHorizontal: 14,
                                  marginRight: idx !== 6 ? 8 : 0,
                                  alignItems: 'center',
                                  minWidth: 36,
                                  flexDirection: 'row',
                                }}
                              >
                                <Text style={{ color: isDark ? '#fff' : '#1976d2', fontWeight: 'bold', fontSize: 16 }}>
                                  {label}
                                  <Text
                                    style={{
                                      fontSize: 15,
                                      color: isDark ? '#fff' : '#1976d2',
                                      marginLeft: 2,
                                      lineHeight: 18,
                                      position: 'relative',
                                      top: -7,
                                    }}
                                  >
                                    {value ? value : '0'}
                                  </Text>
                                </Text>
                              </View>
                            );
                          })}
                        </View>
                      </>
                    )}
                    {wr.onExamination ? (
                      <>
                        <Text style={{ color: isDark ? '#90caf9' : '#1976d2', fontWeight: 'bold', fontSize: 15, marginBottom: 2, marginTop: 8 }}>
                          On Examination
                        </Text>
                        <Text style={{ color: isDark ? '#90caf9' : '#1976d2', fontSize: 15, marginBottom: 2, marginTop: 2 }}>
                          {wr.onExamination}
                        </Text>
                      </>
                    ) : null}
                    {wr.systemicExamination ? (
                      <>
                        <Text style={{ color: isDark ? '#90caf9' : '#1976d2', fontWeight: 'bold', fontSize: 15, marginBottom: 2, marginTop: 8 }}>
                          Systemic Examination
                        </Text>
                        <Text style={{ color: isDark ? '#90caf9' : '#1976d2', fontSize: 15, marginBottom: 2, marginTop: 2 }}>
                          {wr.systemicExamination}
                        </Text>
                      </>
                    ) : null}
                    {(wr.vitalBP || wr.vitalSPO2 || wr.vitalRR || wr.vitalPulse || wr.vitalTemp) ? (
                      <>
                        <Text style={{ color: isDark ? '#90caf9' : '#1976d2', fontWeight: 'bold', fontSize: 15, marginBottom: 2, marginTop: 8 }}>
                          Vital Signs
                        </Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
                          {wr.vitalBP ? (
                            <Text style={{ color: isDark ? '#fff' : '#1976d2', fontSize: 14, marginRight: 12 }}>BP: {wr.vitalBP} mmHg</Text>
                          ) : null}
                          {wr.vitalSPO2 ? (
                            <Text style={{ color: isDark ? '#fff' : '#1976d2', fontSize: 14, marginRight: 12 }}>SPO2: {wr.vitalSPO2}%</Text>
                          ) : null}
                          {wr.vitalRR ? (
                            <Text style={{ color: isDark ? '#fff' : '#1976d2', fontSize: 14, marginRight: 12 }}>RR: {wr.vitalRR}/min</Text>
                          ) : null}
                          {wr.vitalPulse ? (
                            <Text style={{ color: isDark ? '#fff' : '#1976d2', fontSize: 14, marginRight: 12 }}>Pulse: {wr.vitalPulse}/min</Text>
                          ) : null}
                          {wr.vitalTemp ? (
                            <Text style={{ color: isDark ? '#fff' : '#1976d2', fontSize: 14, marginRight: 12 }}>Temp: {wr.vitalTemp}°C</Text>
                          ) : null}
                        </View>
                      </>
                    ) : null}
                    <Text style={{ color: isDark ? '#fff' : '#222', fontWeight: 'bold', fontSize: 15, marginBottom: 2, marginTop: 8 }}>
                      Main Notes
                    </Text>
                    <Text style={{ color: isDark ? '#fff' : '#222', fontSize: 15, marginBottom: 8, marginTop: 2 }}>
                      {wr.text}
                    </Text>
                    {(() => {
                      const attachments: any[] = Array.isArray(wr.attachments)
                        ? wr.attachments
                        : (wr.attachment?.uri ? [wr.attachment] : []);

                      if (!attachments.length) return null;

                      return (
                        <View style={{ marginTop: 10, marginBottom: 2 }}>
                          <Text style={{ color: isDark ? '#90caf9' : '#1976d2', fontWeight: 'bold', fontSize: 15, marginBottom: 6 }}>
                            Attachments
                          </Text>
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                            {attachments.map((att: any, aIdx: number) => {
                              const uri = att?.uri ? String(att.uri) : '';
                              if (!uri) return null;

                              const name = att?.name ? String(att.name) : 'Attachment';
                              const isImage = (att?.type && String(att.type).toLowerCase().includes('image')) || isLikelyImageUri(uri);

                              if (isImage) {
                                return (
                                  <TouchableOpacity
                                    key={uri + aIdx}
                                    onPress={() => openAttachment(uri, name)}
                                    activeOpacity={0.85}
                                    style={{ width: 74, height: 74, borderRadius: 10, overflow: 'hidden', backgroundColor: isDark ? '#23272e' : '#e3f2fd' }}
                                  >
                                    <Image source={{ uri }} style={{ width: '100%', height: '100%', resizeMode: 'cover' }} />
                                  </TouchableOpacity>
                                );
                              }

                              return (
                                <TouchableOpacity
                                  key={uri + aIdx}
                                  onPress={() => openAttachment(uri, name)}
                                  activeOpacity={0.85}
                                  style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    backgroundColor: isDark ? '#181a20' : '#e3f2fd',
                                    borderRadius: 10,
                                    paddingVertical: 10,
                                    paddingHorizontal: 12,
                                    maxWidth: '100%',
                                  }}
                                >
                                  <Ionicons name="document-text-outline" size={18} color={isDark ? '#90caf9' : '#1976d2'} style={{ marginRight: 8 }} />
                                  <Text style={{ color: isDark ? '#fff' : '#1976d2', fontWeight: 'bold', fontSize: 13 }} numberOfLines={1}>
                                    {name}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>
                      );
                    })()}
                    <View style={{ marginTop: 8 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                        <Text style={{ color: isDark ? '#90caf9' : '#1976d2', fontWeight: 'bold', fontSize: 15 }}>
                          Plan
                        </Text>
                        {wr.summary ? (
                          <View style={{ flexDirection: 'row', gap: 8 }}>
                            <TouchableOpacity onPress={() => openEditPlanModal(idx, wr.summary)}>
                              <Ionicons name="create-outline" size={26} color={isDark ? '#90caf9' : '#1976d2'} />
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => {
                              setEditPlanWardRoundIdx(idx);
                              setShowEditPlanModal(true);
                              setEditPlanText('');
                            }}>
                              <Ionicons name="trash-outline" size={26} color="#ff6b6b" />
                            </TouchableOpacity>
                          </View>
                        ) : (
                          <TouchableOpacity onPress={() => openEditPlanModal(idx, '')}>
                            <Ionicons name="add-circle-outline" size={26} color={isDark ? '#90caf9' : '#1976d2'} />
                          </TouchableOpacity>
                        )}
                      </View>
                      {wr.summary ? (
                        <Text style={{ color: isDark ? '#fff' : '#222', fontSize: 15, marginBottom: 8, marginTop: 2 }}>
                          {wr.summary}
                        </Text>
                      ) : (
                        <Text style={{ color: isDark ? '#aaa' : '#999', fontSize: 14, fontStyle: 'italic', marginTop: 2 }}>
                          Add plan here
                        </Text>
                      )}
                    </View>
                    {wr.todos && wr.todos.length > 0 && (
                      <View style={{ marginTop: 4 }}>
                        <Text style={{ color: isDark ? '#90caf9' : '#1976d2', fontWeight: 'bold', fontSize: 15, marginBottom: 2 }}>
                          To Dos:
                        </Text>
                        {Array.isArray(wr.todos) && wr.todos.map((todo: any, tIdx: number) => {
                          const globalTodo = (patientData.todos || []).find((pt: any) => pt.createdAt === todo.createdAt);
                          const isCompleted = globalTodo?.completed;
                          return (
                            <View key={todo.createdAt || tIdx} style={{
                              marginBottom: 8,
                              padding: 8,
                              borderRadius: 8,
                              backgroundColor: isDark ? '#23272e' : '#e3f2fd'
                            }}>
                              <Text style={{ color: isDark ? '#fff' : '#1976d2', fontWeight: 'bold', fontSize: 15 }}>
                                {tIdx + 1}. {todo.title} <Text style={{ color: isDark ? '#90caf9' : '#1976d2', fontSize: 13 }}>({todo.type})</Text>
                              </Text>
                              {todo.details ? (
                                <Text style={{ color: isDark ? '#ccc' : '#444', fontSize: 14, marginTop: 2 }}>
                                  {todo.details}
                                </Text>
                              ) : null}
                              <Text style={{ color: isDark ? '#aaa' : '#888', fontSize: 13, marginTop: 2 }}>
                                {isCompleted ? 'Done' : 'Pending'}
                              </Text>
                              {isCompleted && (
                                <>
                                  <Text style={{ color: isDark ? '#43a047' : '#388e3c', fontWeight: 'bold', fontSize: 14, marginTop: 2 }}>
                                    Result:
                                  </Text>
                                  <Text style={{ color: isDark ? '#fff' : '#222', fontSize: 14, marginBottom: 2 }}>
                                    {globalTodo?.result}
                                  </Text>
                                  {globalTodo?.attachedFile?.uri && (
                                    <TouchableOpacity
                                      onPress={() => openAttachment(globalTodo.attachedFile.uri, globalTodo.attachedFile.name)}
                                      style={{
                                        marginTop: 6,
                                        alignSelf: 'flex-start',
                                        backgroundColor: isDark ? '#181a20' : '#e3f2fd',
                                        borderRadius: 8,
                                        padding: 8,
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                      }}
                                    >
                                      <Ionicons
                                        name={isLikelyImageUri(globalTodo.attachedFile.uri) ? 'image-outline' : 'document-text-outline'}
                                        size={18}
                                        color={isDark ? '#2196F3' : '#1976d2'}
                                        style={{ marginRight: 6 }}
                                      />
                                      <Text style={{ color: isDark ? '#2196F3' : '#1976d2', fontWeight: 'bold', fontSize: 14 }}>
                                        View Attachment
                                      </Text>
                                    </TouchableOpacity>
                                  )}
                                </>
                              )}
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </TouchableOpacity>
                );
              }) // <-- closes the .map function
              ) : (
                <Text style={{ color: isDark ? '#aaa' : '#888', fontSize: 16, textAlign: 'center', marginTop: 24 }}>
                  No ward round sessions yet.
                </Text>
              )}
            </ScrollView>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 18 }}>
              <TouchableOpacity
                style={{
                  backgroundColor: isDark ? '#2196F3' : '#1976d2',
                  borderRadius: 8,
                  paddingVertical: 12,
                  paddingHorizontal: 28,
                  alignItems: 'center',
                  alignSelf: 'flex-start'
                }}
                onPress={async () => {
                  if (selectedWardRounds.length > 0) {
                    // Export only selected ward rounds
                    if (!patientData?.wardRounds) return;
                    const rounds = selectedWardRounds.map(idx => patientData.wardRounds[idx]);
                    if (!rounds.length) {
                      alert('No ward rounds selected.');
                      return;
                    }
                    // Generate modern style HTML for PDF
                    const html = `
                      <html>
                      <head>
                        <meta charset="utf-8" />
                        <style>
                          body { font-family: Arial, sans-serif; margin: 24px; color: #222; }
                          h1 { color: #1976d2; font-size: 2em; margin-bottom: 0.2em; }
                          h2 { color: #2196F3; font-size: 1.2em; margin-top: 1.2em; margin-bottom: 0.2em; }
                          .info { margin-bottom: 1em; }
                          .card { border-radius: 12px; border-left: 6px solid #1976d2; background: #f7fafd; margin-bottom: 24px; padding: 18px 18px 12px 18px; }
                          .label { color: #1976d2; font-weight: bold; }
                          .section { margin-top: 10px; }
                          .todo { margin-left: 12px; margin-bottom: 6px; }
                        </style>
                      </head>
                      <body>
                        <h1>Ward Round Report</h1>
                        <div class="info">
                          <div><span class="label">Name:</span> ${firstName} ${lastName}</div>
                          <div><span class="label">Age:</span> ${age} ${ageMode}</div>
                          <div><span class="label">Sex:</span> ${sex}</div>
                          <div><span class="label">Diagnosis:</span> ${diagnosis}</div>
                        </div>
                        ${rounds.map((wr: any, idx: number) => `
                          <div class="card">
                            <h2>${idx + 1}. Ward Round by ${wr.doctor || 'Unknown'} (${new Date(wr.createdAt).toLocaleString()})</h2>
                            ${wr.complaints ? `<div class="section"><span class="label">Complaints:</span> ${wr.complaints}</div>` : ''}
                            ${wr.onExamination ? `<div class="section"><span class="label">On Examination:</span> ${wr.onExamination}</div>` : ''}
                            ${wr.systemicExamination ? `<div class="section"><span class="label">Systemic Examination:</span> ${wr.systemicExamination}</div>` : ''}
                            ${(wr.vitalBP || wr.vitalSPO2 || wr.vitalRR || wr.vitalPulse || wr.vitalTemp) ? `<div class="section"><span class="label">Vitals:</span> ${[wr.vitalBP ? `BP: ${wr.vitalBP} mmHg` : '', wr.vitalSPO2 ? `SPO2: ${wr.vitalSPO2}%` : '', wr.vitalRR ? `RR: ${wr.vitalRR}/min` : '', wr.vitalPulse ? `Pulse: ${wr.vitalPulse}/min` : '', wr.vitalTemp ? `Temp: ${wr.vitalTemp}°C` : ''].filter(Boolean).join(' | ')}</div>` : ''}
                            <div class="section"><span class="label">Main Notes:</span> ${wr.text || ''}</div>
                            ${wr.todos && wr.todos.length > 0 ? `<div class="section"><span class="label">To Dos:</span><ul>${wr.todos.map((todo: any, tIdx: number) => `<li class="todo">${todo.title} (${todo.type}) - ${todo.details || ''} ${todo.completed ? '✅' : '⏳'}</li>`).join('\n')}</ul></div>` : ''}
                          </div>
                        `).join('')}
                      </body>
                      </html>
                    `;
                    try {
                      const { uri } = await Print.printToFileAsync({ html });
                      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Export Ward Round PDF' });
                    } catch (e) {
                      alert('Export failed: ' + (e && (e as any).message ? (e as any).message : e));
                    }
                  } else {
                    // Default: export all ward rounds
                    handleExportWardRoundPDF(new Date()); // fallback to all rounds
                  }
                }}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>{selectedWardRounds.length > 0 ? 'Export Selected' : 'Export'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{
                  backgroundColor: '#888',
                  borderRadius: 8,
                  paddingVertical: 12,
                  paddingHorizontal: 28,
                  alignItems: 'center',
                  alignSelf: 'flex-end',
                }}
                onPress={() => setShowWardRoundsModal(false)}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Plan Modal */}
      <Modal
        visible={showEditPlanModal}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setShowEditPlanModal(false)}
      >
        <KeyboardAvoidingView
          style={{ flex: 1, backgroundColor: isDark ? '#181a20' : '#fff' }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }}
            keyboardShouldPersistTaps="handled"
          >
            <View style={{ padding: 20, paddingTop: 24 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                <Text style={{
                  fontSize: 24,
                  fontWeight: 'bold',
                  color: isDark ? '#fff' : '#1976d2',
                }}>
                  {editPlanText ? 'Edit Plan' : 'Add Plan'}
                </Text>
                <TouchableOpacity onPress={() => setShowEditPlanModal(false)}>
                  <Ionicons name="close-circle" size={32} color={isDark ? '#fff' : '#1976d2'} />
                </TouchableOpacity>
              </View>
              
              <TextInput
                style={{
                  borderWidth: 1,
                  borderRadius: 12,
                  padding: 16,
                  fontSize: 16,
                  minHeight: 280,
                  marginBottom: 20,
                  color: isDark ? '#fff' : '#111',
                  borderColor: isDark ? '#2196F3' : '#0a7ea4',
                  backgroundColor: isDark ? '#23272e' : '#fff',
                  textAlignVertical: 'top',
                }}
                placeholder="Enter each item on a new line..."
                placeholderTextColor={isDark ? '#aaa' : '#888'}
                value={editPlanText}
                onChangeText={(text) => {
                  // Auto-number on new line
                  if (text.includes('\n') && !editPlanText.includes('\n')) {
                    const lines = text.split('\n');
                    const numberedLines = lines.map((line, idx) => {
                      const trimmed = line.trim();
                      if (!trimmed) return '';
                      if (trimmed.match(/^\d+\./)) return trimmed;
                      return `${idx + 1}. ${trimmed}`;
                    }).filter(line => line);
                    numberedLines.push('');
                    setEditPlanText(numberedLines.join('\n'));
                  } else {
                    const lines = text.split('\n');
                    const numberedLines = lines.map((line, idx) => {
                      const trimmed = line.trim();
                      if (!trimmed) return '';
                      if (trimmed.match(/^\d+\./)) return trimmed;
                      return `${idx + 1}. ${trimmed}`;
                    });
                    setEditPlanText(numberedLines.join('\n'));
                  }
                }}
                multiline
                numberOfLines={10}
              />

              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 12 }}>
                {editPlanText && (
                  <TouchableOpacity
                    style={{
                      backgroundColor: '#e53935',
                      paddingVertical: 14,
                      paddingHorizontal: 28,
                      borderRadius: 8,
                      alignItems: 'center',
                      minWidth: 100,
                    }}
                    onPress={handleDeletePlan}
                  >
                    <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Delete</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={{
                    backgroundColor: '#888',
                    paddingVertical: 14,
                    paddingHorizontal: 28,
                    borderRadius: 8,
                    alignItems: 'center',
                    minWidth: 100,
                  }}
                  onPress={() => setShowEditPlanModal(false)}
                >
                  <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{
                    backgroundColor: isDark ? '#2196F3' : '#0a7ea4',
                    paddingVertical: 14,
                    paddingHorizontal: 28,
                    borderRadius: 8,
                    alignItems: 'center',
                    minWidth: 100,
                  }}
                  onPress={handleSavePlan}
                >
                  <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* Comprehensive History Modal */}
      <Modal
        visible={showComprehensiveHistoryModal}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setShowComprehensiveHistoryModal(false)}
      >
        <View style={{
          flex: 1,
          backgroundColor: isDark ? '#181a20' : '#fff'
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: isDark ? '#23272e' : '#e3f2fd', borderBottomWidth: 1, borderBottomColor: isDark ? '#444' : '#ccc' }}>
            <Text style={{ flex: 1, fontSize: 18, fontWeight: 'bold', color: isDark ? '#fff' : '#1976d2' }}>Comprehensive History</Text>
            <TouchableOpacity onPress={() => setShowComprehensiveHistoryModal(false)} style={{ padding: 8 }}>
              <Ionicons name="close-circle" size={32} color={isDark ? '#fff' : '#1976d2'} />
            </TouchableOpacity>
          </View>
          <ScrollView style={{ flex: 1, padding: 16 }}>
            <ComprehensiveHistory 
              patientData={patientData} 
              isDark={isDark} 
              onSave={async (comprehensiveHistory) => {
                const updated = { ...patientData, comprehensiveHistory };
                setPatientData(updated);
                await savePatientData(updated);
              }}
              onClose={() => setShowComprehensiveHistoryModal(false)}
            />
          </ScrollView>
        </View>
      </Modal>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    paddingVertical: 32,
    borderBottomWidth: 1,
    borderColor: '#e3f2fd',
    marginBottom: 16,
  },
  section: {
    paddingHorizontal: 24,
    marginBottom: 32,
  },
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
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 24,
    marginBottom: 32,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  actionButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    width: '95%',
    maxHeight: '95%',
    backgroundColor: '#222',
    borderRadius: 16,
    overflow: 'hidden',
  },
  modalScrollContent: {
    padding: 20,
    alignItems: 'stretch',
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 16,
    alignSelf: 'center',
  },
  wardRoundInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    minHeight: 160,
    marginBottom: 12,
  },
  wardDoctorInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 12,
  },
  addToDoButton: {
    alignSelf: 'flex-start',
    width: '48%',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 8,
    marginTop: 8,
  },
  addToDoButtonText: {
    fontWeight: 'bold',
    fontSize: 16,
  },
  todoModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  todoModalContainer: {
    width: '90%',
    borderRadius: 16,
    padding: 24,
    alignItems: 'stretch',
    elevation: 8,
  },
  dropdownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 4,
    justifyContent: 'space-between',
  },
  dropdownOptions: {
    borderWidth: 1,
    borderColor: '#2196F3',
    borderRadius: 8,
    marginTop: 2,
    marginBottom: 12,
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  dropdownOption: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  todoTitleInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginTop: 16,
    marginBottom: 10,
  },
  todoDetailsInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    minHeight: 80,
    marginBottom: 10,
  },
});