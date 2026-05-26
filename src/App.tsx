import React, { useState, useEffect, useMemo } from 'react';
import { 
  Student, 
  AttendanceLog, 
  ParentNotification, 
  AttendanceStatus, 
  AttendanceSettings 
} from './types';
import { 
  INITIAL_STUDENTS, 
  INITIAL_ATTENDANCE_LOGS, 
  INITIAL_NOTIFICATIONS, 
  DEFAULT_SETTINGS 
} from './data';
import StudentCard from './components/StudentCard';
import ScannerTab from './components/ScannerTab';
import HistoryTab from './components/HistoryTab';
import NotificationCenter from './components/NotificationCenter';
import { 
  Users, 
  QrCode, 
  History, 
  MessageSquare, 
  Plus, 
  Search, 
  CheckCircle, 
  UserPlus, 
  UserCheck,
  Settings, 
  Info, 
  Sliders, 
  Sparkles,
  Wifi,
  Volume2,
  X,
  MapPin,
  Clock
} from 'lucide-react';

export default function App() {
  // --- Persistent Local State ---
  const [students, setStudents] = useState<Student[]>(() => {
    const local = localStorage.getItem('school_students');
    return local ? JSON.parse(local) : INITIAL_STUDENTS;
  });

  const [logs, setLogs] = useState<AttendanceLog[]>(() => {
    const local = localStorage.getItem('school_attendance_logs');
    return local ? JSON.parse(local) : INITIAL_ATTENDANCE_LOGS;
  });

  const [notifications, setNotifications] = useState<ParentNotification[]>(() => {
    const local = localStorage.getItem('school_parent_notifications');
    return local ? JSON.parse(local) : INITIAL_NOTIFICATIONS;
  });

  const [settings, setSettings] = useState<AttendanceSettings>(() => {
    const local = localStorage.getItem('school_settings');
    return local ? JSON.parse(local) : DEFAULT_SETTINGS;
  });

  // --- View Control ---
  const [activeTab, setActiveTab] = useState<'scan' | 'siswa' | 'log' | 'notifikasi'>('scan');

  // --- Student Registration Form Modal ---
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [newStudentId, setNewStudentId] = useState<string>('');
  const [newStudentName, setNewStudentName] = useState<string>('');
  const [newStudentGrade, setNewStudentGrade] = useState<string>('XI RPL 1');
  const [newStudentGender, setNewStudentGender] = useState<'L' | 'P'>('L');
  const [newStudentParentName, setNewStudentParentName] = useState<string>('');
  const [newStudentParentPhone, setNewStudentParentPhone] = useState<string>('');
  const [regError, setRegError] = useState<string>('');

  // --- Search and Filter on Student Tab ---
  const [studentSearch, setStudentSearch] = useState<string>('');
  const [studentGradeFilter, setStudentGradeFilter] = useState<string>('semua');

  // --- Sync State to LocalStorage ---
  useEffect(() => {
    localStorage.setItem('school_students', JSON.stringify(students));
  }, [students]);

  useEffect(() => {
    localStorage.setItem('school_attendance_logs', JSON.stringify(logs));
  }, [logs]);

  useEffect(() => {
    localStorage.setItem('school_parent_notifications', JSON.stringify(notifications));
  }, [notifications]);

  useEffect(() => {
    localStorage.setItem('school_settings', JSON.stringify(settings));
  }, [settings]);

  // --- Extract All Avail Grade Classes ---
  const distinctGrades = useMemo(() => {
    const list = students.map(s => s.grade);
    return ['semua', ...Array.from(new Set(list))];
  }, [students]);

  // --- Calculations for Today's Stats ---
  const todayStats = useMemo(() => {
    const todayStr = new Date().toDateString();
    const todayLogs = logs.filter(log => new Date(log.timestamp).toDateString() === todayStr);
    
    let present = 0;
    let late = 0;
    let izin = 0;
    let sakit = 0;

    todayLogs.forEach(l => {
      if (l.status === 'hadir') present++;
      if (l.status === 'terlambat') late++;
      if (l.status === 'izin') izin++;
      if (l.status === 'sakit') sakit++;
    });

    const totalStudentsCount = students.filter(s => s.isActive).length;
    const totalTodayAbsens = present + late + izin + sakit;
    const alpaListCount = Math.max(0, totalStudentsCount - totalTodayAbsens);

    return {
      present,
      late,
      izin,
      sakit,
      alpa: alpaListCount,
      totalTodayAbsens,
      totalActiveStudents: totalStudentsCount
    };
  }, [logs, students]);

  // --- Filtered Student list for viewing ---
  const filteredStudents = useMemo(() => {
    return students.filter(s => {
      const matchQuery = s.name.toLowerCase().includes(studentSearch.toLowerCase()) || 
                          s.id.includes(studentSearch);
      const matchGrade = studentGradeFilter === 'semua' || s.grade === studentGradeFilter;
      return matchQuery && matchGrade;
    });
  }, [students, studentSearch, studentGradeFilter]);

  // --- SUCCESS SCAN HANDLER (MAIN ENGINE) ---
  const handleAttendanceScanned = (
    studentId: string, 
    method: string, 
    forcedNotes?: string,
    forcedStatus?: AttendanceStatus
  ): { success: boolean; message: string; log?: AttendanceLog } => {
    
    // 1. Locate student
    const student = students.find(s => s.id === studentId);
    if (!student) {
      return { 
        success: false, 
        message: `Gagal mencatat kehadiran. Kartu Pelajar dengan NIS '${studentId}' tidak terdaftar dalam database sekolah.`
      };
    }

    // 2. Double tap safety checks (cannot tap twice in the same minute)
    const now = new Date();
    const todayStr = now.toDateString();
    const doubleTap = logs.find(log => 
      log.studentId === studentId && 
      new Date(log.timestamp).toDateString() === todayStr &&
      Math.abs((new Date(log.timestamp).getTime() - now.getTime()) / 60000) < 1 // inside 1 minute bracket
    );

    if (doubleTap) {
      return {
        success: false,
        message: `Siswa "${student.name}" sudah melakukan absensi baru saja (${new Date(doubleTap.timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}). Transaksi ganda ditolak.`
      };
    }

    // 3. Define Attendance Status based on school configurations
    let resolvedStatus: AttendanceStatus = 'hadir';
    let diagnosticNotes = forcedNotes || 'Tepat waktu di gerbang utama';
    
    if (forcedStatus) {
      resolvedStatus = forcedStatus;
    } else {
      // Automatic timing system logic
      const currentTimeStr = now.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });
      if (currentTimeStr > settings.lateTime) {
        resolvedStatus = 'terlambat';
        const minsLate = calculateMinutesDifference(settings.startTime, currentTimeStr);
        diagnosticNotes = `Terlambat ${minsLate} menit dari jam masuk sekolah (${settings.startTime})`;
      }
    }

    // 4. Create log object
    const newLogId = `log-${Date.now()}`;
    const newLog: AttendanceLog = {
      id: newLogId,
      studentId: student.id,
      studentName: student.name,
      grade: student.grade,
      timestamp: now.toISOString(),
      status: resolvedStatus,
      notes: diagnosticNotes,
      scannerDevice: method,
      notifiedParent: true,
      notificationId: `notif-${Date.now()}`
    };

    // 5. Generate and dispatch Parent Notification structure
    const parentMsg = generateParentNotificationMessage(student, resolvedStatus, now, diagnosticNotes);
    const newNotif: ParentNotification = {
      id: newLog.notificationId!,
      studentId: student.id,
      studentName: student.name,
      parentName: student.parentName,
      parentPhone: student.parentPhone,
      timestamp: now.toISOString(),
      message: parentMsg,
      status: 'delivered', // simulated instant delivery
      channel: 'WhatsApp'
    };

    // Update States
    setLogs(prev => [newLog, ...prev]);
    setNotifications(prev => [newNotif, ...prev]);

    // Simulated "Read" WhatsApp status update
    setTimeout(() => {
      setNotifications(currentNotifs => {
        return currentNotifs.map(n => n.id === newNotif.id ? { ...n, status: 'read' as const } : n);
      });
    }, 4000);

    return {
      success: true,
      message: `Kehadiran ${student.name} (${student.grade}) terdaftar dengan status ${resolvedStatus.toUpperCase()}. Notifikasi WhatsApp otomatis terkirim.`,
      log: newLog
    };
  };

  // Dispatch manual notification from form
  const handleSendManualNotification = (studentId: string, customMessage: string) => {
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    const newNotif: ParentNotification = {
      id: `notif-manual-${Date.now()}`,
      studentId: student.id,
      studentName: student.name,
      parentName: student.parentName,
      parentPhone: student.parentPhone,
      timestamp: new Date().toISOString(),
      message: customMessage,
      status: 'delivered',
      channel: 'WhatsApp'
    };

    setNotifications(prev => [newNotif, ...prev]);

    setTimeout(() => {
      setNotifications(currentNotifs => {
        return currentNotifs.map(n => n.id === newNotif.id ? { ...n, status: 'read' as const } : n);
      });
    }, 4000);
  };

  // --- Register New Student Handler ---
  const handleRegisterStudent = (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');

    if (!newStudentId || !newStudentName || !newStudentParentName || !newStudentParentPhone) {
      setRegError('Lengkapi seluruh biodata wajib siswa!');
      return;
    }

    // Check pre-existence
    const exists = students.find(s => s.id === newStudentId);
    if (exists) {
      setRegError(`Nomor Induk Siswa (NIS) '${newStudentId}' sudah digunakan oleh ${exists.name}!`);
      return;
    }

    // Avatar Colors List randomizer helper
    const colors = ['bg-blue-600', 'bg-emerald-600', 'bg-purple-600', 'bg-rose-600', 'bg-amber-600', 'bg-indigo-600', 'bg-teal-600', 'bg-pink-600'];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];

    const addedStudent: Student = {
      id: newStudentId,
      name: newStudentName,
      grade: newStudentGrade,
      gender: newStudentGender,
      parentName: newStudentParentName,
      parentPhone: newStudentParentPhone,
      avatarColor: randomColor,
      isActive: true
    };

    setStudents(prev => [...prev, addedStudent]);
    
    // Clear forms
    setNewStudentId('');
    setNewStudentName('');
    setNewStudentParentName('');
    setNewStudentParentPhone('');
    setShowAddModal(false);
  };

  // --- Reset Entire Database to Initial Setup ---
  const handleResetDatabase = () => {
    if (window.confirm("Apakah Anda yakin ingin mengatur ulang data ke parameter pabrikan? Semua log aktivitas baru akan dihapus.")) {
      localStorage.removeItem('school_students');
      localStorage.removeItem('school_attendance_logs');
      localStorage.removeItem('school_parent_notifications');
      localStorage.removeItem('school_settings');
      
      setStudents(INITIAL_STUDENTS);
      setLogs(INITIAL_ATTENDANCE_LOGS);
      setNotifications(INITIAL_NOTIFICATIONS);
      setSettings(DEFAULT_SETTINGS);
      setActiveTab('scan');
    }
  };

  // Helper calculating late duration
  function calculateMinutesDifference(start: string, current: string): number {
    const [startH, startM] = start.split(':').map(Number);
    const [currH, currM] = current.split(':').map(Number);
    const diff = (currH * 60 + currM) - (startH * 60 + startM);
    return diff > 0 ? diff : 0;
  }

  // Indonesian WhatsApp template formatter
  function generateParentNotificationMessage(
    student: Student, 
    status: AttendanceStatus, 
    date: Date, 
    notes: string
  ): string {
    const formatTime = date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const formatDates = date.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    
    let welcomeText = `Yth. Bapak/Ibu ${student.parentName},\n\nKami menginfokan bahwa siswa Anda:\n📌 Nama: *${student.name}*\n🏫 Kelas: ${student.grade}\n🔑 NIS: ${student.id}\n\n`;

    if (status === 'hadir') {
      welcomeText += `Telah berhasil melakukan absensi *MASUAK TEPAT WAKTU* pada hari ${formatDates} pukul *${formatTime}* WIB. Terima kasih atas disiplin belajar yang dijaga.`;
    } else if (status === 'terlambat') {
      welcomeText += `Telah tercatat *TERLAMBAT* masuk sekolah pada hari ${formatDates} pukul *${formatTime}* WIB.\n⚠️ Keterangan: ${notes}.\n\nSekolah mengharapkan kerjasama Bapak/Ibu untuk memberikan pembinaan kedisiplinan di rumah.`;
    } else if (status === 'sakit') {
      welcomeText += `Telah dikonfirmasi *SAKIT* pada hari ${formatDates} pukul *${formatTime}* WIB.\n🩺 Keterangan: ${notes}.\nSemoga lekas sembuh dan dapat beraktivitas kembali.`;
    } else if (status === 'izin') {
      welcomeText += `Telah dikonfirmasi *IZIN* meninggalkan sekolah pada hari ${formatDates} pukul *${formatTime}* WIB.\n✈️ Keterangan: ${notes}. Terima kasih.`;
    }

    welcomeText += `\n\n_Pesan otomatis dikirim oleh sistem RFID & QR Absensi ${DEFAULT_SETTINGS.schoolName}_`;
    return welcomeText;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between font-sans">
      
      {/* 1. Global Navigation Navbar */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="h-16 flex justify-between items-center">
            
            {/* Branding Logo */}
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-indigo-800 flex items-center justify-center text-white shadow-md shadow-indigo-100/40">
                <QrCode className="w-5.5 h-5.5" />
              </div>
              <div>
                <h1 className="text-sm font-extrabold text-slate-800 tracking-tight leading-none">
                  SIMS Absensi QR <span className="text-indigo-600">Pro</span>
                </h1>
                <span className="text-[10px] text-indigo-600 font-bold tracking-widest font-mono uppercase">
                  {settings.schoolName}
                </span>
              </div>
            </div>

            {/* Quick Stats Panel for Desktop */}
            <div className="hidden lg:flex items-center gap-6 text-xs text-slate-500 font-medium">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                <span>Hadir Hari Ini: <strong>{todayStats.present + todayStats.late}</strong> / {todayStats.totalActiveStudents} Siswa</span>
              </div>
              <div className="w-px h-4 bg-slate-200"></div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                <span>Terlambat: <strong>{todayStats.late}</strong></span>
              </div>
            </div>

            {/* Config Shortcut Reset bar */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleResetDatabase}
                id="btn-reset-db"
                className="text-[11px] font-bold text-slate-400 hover:text-rose-600 p-2 border border-transparent hover:border-rose-100 hover:bg-rose-50 rounded-xl transition duration-150 flex items-center gap-1"
                title="Atur Ulang Data Pembelajaran"
              >
                <span>Reset Database</span>
              </button>
            </div>

          </div>
        </div>
      </header>

      {/* 2. Top Banner Statistics Overview */}
      <section className="bg-white border-b border-slate-100 py-3.5 px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-lg font-bold font-mono">
              JAM MASUK: {settings.startTime} (TOLERANSI: {settings.lateTime})
            </span>
            <span className="text-slate-300">|</span>
            <span className="text-slate-500 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              Sistem Kategori Otomatis Aktif
            </span>
          </div>

          <div className="flex items-center gap-1 bg-slate-50 px-3 py-1 rounded-xl text-xs font-semibold text-slate-600 border border-slate-150">
            <span className="w-2 h-2 rounded-full bg-green-500 inline-block animate-pulse"></span>
            <span>Parent Gateway:</span>
            <span className="text-emerald-700 font-bold uppercase font-mono">100% Ready (WA)</span>
          </div>
        </div>
      </section>

      {/* 3. Main Body Container (Double Column / Flexible Grid Layout) */}
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        
        {/* Nav Toolbar selection (Mobile styled buttons) */}
        <div className="bg-white p-1.5 rounded-2xl border border-slate-100 shadow-sm grid grid-cols-4 gap-1 mb-6 max-w-2xl mx-auto">
          <button
            onClick={() => setActiveTab('scan')}
            id="tab-scan-qr"
            className={`py-3 px-2 rounded-xl text-xs font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1.5 select-none ${
              activeTab === 'scan'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100/50 font-black'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <QrCode className="w-4 h-4" />
            <span>Pindai QR</span>
          </button>
          
          <button
            onClick={() => setActiveTab('siswa')}
            id="tab-siswa-roster"
            className={`py-3 px-2 rounded-xl text-xs font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1.5 select-none ${
              activeTab === 'siswa'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100/50 font-black'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Daftar Siswa</span>
          </button>

          <button
            onClick={() => setActiveTab('log')}
            id="tab-log-attendance"
            className={`py-3 px-2 rounded-xl text-xs font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1.5 select-none ${
              activeTab === 'log'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100/50 font-black'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Riwayat Log</span>
          </button>

          <button
            onClick={() => setActiveTab('notifikasi')}
            id="tab-notif-center"
            className={`py-3 px-2 rounded-xl text-xs font-bold transition flex flex-col sm:flex-row items-center justify-center gap-1.5 select-none ${
              activeTab === 'notifikasi'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100/50 font-black'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span className="relative">
              Notifikasi Ortu
              {notifications.length > 0 && (
                <span className="absolute -top-1.5 -right-2 bg-rose-500 text-white font-mono font-bold px-1 rounded-full text-[8px] leading-tight">
                  {notifications.filter(n => n.status === 'delivered').length || ''}
                </span>
              )}
            </span>
          </button>
        </div>

        {/* Tab View Switch Renderers with animations or clean standard flex */}
        <div className="transition-all duration-300">
          
          {/* TAB 1: Real-time scan engine terminal */}
          {activeTab === 'scan' && (
            <ScannerTab 
              students={students} 
              onAttendanceScanned={handleAttendanceScanned} 
              recentLogs={logs}
            />
          )}

          {/* TAB 2: Students Roster directory */}
          {activeTab === 'siswa' && (
            <div className="space-y-6">
              
              {/* Header block with "Tambah Siswa Baru" trigger */}
              <div className="bg-white p-5 rounded-2xl border border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
                <div>
                  <h3 className="font-extrabold text-slate-800 text-base">Direktori & Kartu QR Siswa</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Kelola data siswa, unduh Kartu QR absensi, atau lakukan pemindaian manual.</p>
                </div>
                
                <button
                  onClick={() => setShowAddModal(true)}
                  id="btn-trigger-add-siswa"
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs py-2.5 px-4 rounded-xl flex items-center gap-1.5 active:scale-95 shadow-md shadow-indigo-100/40 transition"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Tambah Siswa Baru</span>
                </button>
              </div>

              {/* Filtering Student parameters */}
              <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col sm:flex-row gap-3">
                <div className="relative flex-grow">
                  <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Cari Siswa berdasarkan Nama atau NIS..."
                    className="w-full pl-9 pr-4 py-2 bg-slate-50 text-xs text-slate-705 border border-slate-100 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
                  />
                  {studentSearch && (
                    <button onClick={() => setStudentSearch('')} className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="sm:w-56">
                  <select
                    value={studentGradeFilter}
                    onChange={(e) => setStudentGradeFilter(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-100 rounded-xl text-slate-700 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="semua">Semua Kelas</option>
                    {distinctGrades.filter(g => g !== 'semua').map(grade => (
                      <option key={grade} value={grade}>Kelas {grade}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Roster Cards Output Grid */}
              {filteredStudents.length === 0 ? (
                <div className="bg-white text-center py-16 rounded-2xl border border-slate-100">
                  <span className="text-4xl">👥</span>
                  <h4 className="font-bold text-slate-700 mt-3 text-sm">Tidak Ada Siswa Ditemukan</h4>
                  <p className="text-xs text-slate-400 mt-1">Coba sesuaikan penyaring pencarian Anda atau tambahkan siswa baru lewat tombol di atas.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                  {filteredStudents.map((std) => (
                    <StudentCard 
                      key={std.id} 
                      student={std} 
                      onSimulateScan={(id) => {
                        handleAttendanceScanned(id, 'Tap Cepat Kartu');
                        setActiveTab('scan'); // Shift view to scanning to view logs!
                      }}
                    />
                  ))}
                </div>
              )}

            </div>
          )}

          {/* TAB 3: Advanced Logs history */}
          {activeTab === 'log' && (
            <HistoryTab 
              logs={logs} 
              students={students} 
            />
          )}

          {/* TAB 4: Parent notifications ledger and visual SMS simulation */}
          {activeTab === 'notifikasi' && (
            <NotificationCenter 
              notifications={notifications} 
              students={students} 
              onSendManualNotification={handleSendManualNotification}
            />
          )}

        </div>

      </main>

      {/* 4. MODAL DRAWER - ADD NEW STUDENT */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl border border-slate-100 max-w-md w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            
            {/* Modal Header */}
            <div className="bg-indigo-900 p-5 text-white flex justify-between items-center relative overflow-hidden">
              <div className="absolute right-0 top-0 w-24 h-24 bg-indigo-850/20 rounded-full translate-x-8 -translate-y-8"></div>
              <div className="z-10 flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-indigo-400" />
                <h4 className="font-bold text-base">Registrasi & Cetak Kartu Siswa</h4>
              </div>
              <button 
                onClick={() => setShowAddModal(false)}
                className="p-1 px-2.5 hover:bg-white/10 rounded-lg text-white font-bold transition outline-none"
              >
                ✕
              </button>
            </div>

            {/* Modal Input Form */}
            <form onSubmit={handleRegisterStudent} className="p-6 space-y-4 text-xs">
              {regError && (
                <div className="p-3 bg-rose-50 border border-rose-100 text-rose-700 rounded-xl font-medium flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-rose-500" />
                  <span>{regError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Nomor Induk Siswa (NIS)*</label>
                  <input
                    type="text"
                    required
                    pattern="[0-9]+"
                    placeholder="Contoh: 20261013"
                    value={newStudentId}
                    onChange={(e) => setNewStudentId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-700 font-mono font-bold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-600 mb-1">Kelas / Jurusan*</label>
                  <select
                    value={newStudentGrade}
                    onChange={(e) => setNewStudentGrade(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-700 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="X DKV 1">X DKV 1</option>
                    <option value="XI RPL 1">XI RPL 1</option>
                    <option value="XI TKJ 2">XI TKJ 2</option>
                    <option value="XII RPL 2">XII RPL 2</option>
                    <option value="XII IPS">XII IPS</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-600 mb-1">Nama Lengkap Siswa*</label>
                <input
                  type="text"
                  required
                  placeholder="Nama lengkap..."
                  value={newStudentName}
                  onChange={(e) => setNewStudentName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-700 font-bold focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-600 mb-1">Jenis Kelamin*</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="new_student_gen"
                      checked={newStudentGender === 'L'}
                      onChange={() => setNewStudentGender('L')}
                      className="accent-indigo-600"
                    />
                    Laki-laki (L)
                  </label>
                  <label className="flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="new_student_gen"
                      checked={newStudentGender === 'P'}
                      onChange={() => setNewStudentGender('P')}
                      className="accent-indigo-600"
                    />
                    Perempuan (P)
                  </label>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3 mt-1 space-y-3">
                <p className="text-[10px] text-slate-400 uppercase tracking-widest font-bold">Informasi Kontak Wali Murid</p>
                
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Nama Bapak/Ibu (Orang Tua)*</label>
                  <input
                    type="text"
                    required
                    placeholder="Nama wali murid..."
                    value={newStudentParentName}
                    onChange={(e) => setNewStudentParentName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-700 font-bold focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nomor WhatsApp Orang Tua*</label>
                  <input
                    type="tel"
                    required
                    placeholder="Contoh: 0812-xxxx-xxxx"
                    value={newStudentParentPhone}
                    onChange={(e) => setNewStudentParentPhone(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-700 font-mono font-bold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <p className="text-[10px] text-slate-400 mt-1 italic">
                    *Aliran notifikasi real-time WhatsApp akan didispatch ke nomor ini.
                  </p>
                </div>
              </div>

              {/* Submit CTA */}
              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-2.5 border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  id="btn-confirm-save-siswa"
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md shadow-indigo-100/40 active:scale-95 transition"
                >
                  Daftarkan Siswa
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* 5. Minimalist UI Branding Footer */}
      <footer className="bg-white border-t border-slate-100 py-4 text-center text-xs text-slate-400 font-mono font-medium">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-2">
          <span>© 2026 {DEFAULT_SETTINGS.schoolName}. All rights reserved.</span>
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
            Node Container Active • v2.1.0-Release SPA
          </span>
        </div>
      </footer>

    </div>
  );
}
