import React, { useState, useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Student, AttendanceLog, AttendanceStatus } from '../types';
import { 
  Camera, 
  CameraOff, 
  Upload, 
  User, 
  CheckCircle, 
  AlertCircle, 
  QrCode, 
  Volume2, 
  VolumeX, 
  Info,
  Clock,
  Send,
  Loader2,
  RefreshCw
} from 'lucide-react';

interface ScannerTabProps {
  students: Student[];
  onAttendanceScanned: (studentId: string, method: string, notes?: string, customStatus?: AttendanceStatus) => { success: boolean; message: string; log?: AttendanceLog };
  recentLogs: AttendanceLog[];
}

export default function ScannerTab({ students, onAttendanceScanned, recentLogs }: ScannerTabProps) {
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [scanResult, setScanResult] = useState<{ success: boolean; message: string } | null>(null);
  const [scannedStudent, setScannedStudent] = useState<Student | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [cameraError, setCameraError] = useState<string>('');
  
  // Simulator State
  const [selectedSimStudent, setSelectedSimStudent] = useState<string>('');
  const [simulationActive, setSimulationActive] = useState<boolean>(false);
  const [simProgress, setSimProgress] = useState<number>(0);
  const [simNotes, setSimNotes] = useState<string>('');
  const [simStatusOverride, setSimStatusOverride] = useState<string>('auto');

  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
  const qrReaderId = 'qr-reader-element';

  // Synth beep using Web Audio API for satisfactory scan chime
  const playBeep = () => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(980, audioCtx.currentTime); // High pitched beep
      gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.15);
    } catch (err) {
      console.warn('Audio beep could not be played:', err);
    }
  };

  // Error chime for non-registered students
  const playErrorBeep = () => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, audioCtx.currentTime); // Low buzz
      gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.3);
    } catch (err) {
      console.warn('Audio beep could not be played:', err);
    }
  };

  // Real Camera scan useEffect
  useEffect(() => {
    if (isCameraActive) {
      setCameraError('');
      // Wait for element to present
      const timer = setTimeout(() => {
        const html5QrCode = new Html5Qrcode(qrReaderId);
        html5QrCodeRef.current = html5QrCode;

        html5QrCode.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: (width, height) => {
              const size = Math.min(width, height) * 0.7;
              return { width: size, height: size };
            }
          },
          (decodedText) => {
            // Success QR Scan
            handleQRCodeScanned(decodedText, 'Kamera Utama');
          },
          (errorMessage) => {
            // Keep scanning, silent errors to prevent flooding logs
          }
        ).catch((err) => {
          console.error("Camera startup failed:", err);
          setCameraError('Gagal mengakses kamera. Kamera di dalam iFrame mungkin memerlukan izin sistem, silakan gunakan mode Unggah Foto atau Simulasi Cepat.');
          setIsCameraActive(false);
        });
      }, 300);

      return () => {
        clearTimeout(timer);
        stopCamera();
      };
    }
  }, [isCameraActive]);

  const stopCamera = async () => {
    if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
      try {
        await html5QrCodeRef.current.stop();
      } catch (err) {
        console.error("Failed to stop scanning:", err);
      }
    }
  };

  const toggleCamera = async () => {
    if (isCameraActive) {
      await stopCamera();
      setIsCameraActive(false);
    } else {
      setIsCameraActive(true);
    }
  };

  // Core callback when a student code is parsed
  const handleQRCodeScanned = (studentId: string, deviceName: string, notes?: string, customStatus?: AttendanceStatus) => {
    const res = onAttendanceScanned(studentId, deviceName, notes, customStatus);
    
    if (res.success && res.log) {
      playBeep();
      const std = students.find(s => s.id === studentId);
      if (std) {
        setScannedStudent(std);
      }
      setScanResult({ success: true, message: res.message });
    } else {
      playErrorBeep();
      setScannedStudent(null);
      setScanResult({ success: false, message: res.message });
    }

    // Auto-clear success banner after 6 seconds to prepare for next student
    setTimeout(() => {
      setScanResult(null);
      setScannedStudent(null);
    }, 6000);
  };

  // Handle uploaded image representing QR Code
  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const html5QrCode = new Html5Qrcode(qrReaderId);
    setScanResult({ success: true, message: 'Membaca gambar...' });

    html5QrCode.scanFile(file, true)
      .then((decodedText) => {
        handleQRCodeScanned(decodedText, 'Unggah Foto QR');
      })
      .catch((err) => {
        console.error('File scan error:', err);
        playErrorBeep();
        setScanResult({ success: false, message: 'Gagal mendeteksi kode QR dari gambar. Pastikan gambar QR tajam dan jelas.' });
      });
  };

  // Trigger Mock Scanning Sequence
  const triggerSimulation = () => {
    if (!selectedSimStudent) return;
    setSimulationActive(true);
    setSimProgress(10);
    setScanResult(null);
    setScannedStudent(null);

    const interval = setInterval(() => {
      setSimProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimeout(() => {
            setSimulationActive(false);
            const overrideStatus = simStatusOverride !== 'auto' ? simStatusOverride as AttendanceStatus : undefined;
            handleQRCodeScanned(
              selectedSimStudent, 
              'Simulasi Pembacaan QR', 
              simNotes || 'Melalui Konsol Penguji Aplikasi',
              overrideStatus
            );
          }, 400);
          return 100;
        }
        return prev + 30; // quick simulation steps
      });
    }, 200);
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-gradient-to-br from-indigo-800 to-indigo-950 text-white rounded-2xl p-5 shadow-sm relative overflow-hidden">
        <div className="absolute right-0 top-0 w-32 h-32 bg-indigo-700/20 rounded-full translate-x-8 -translate-y-8"></div>
        <div className="relative z-10 flex justify-between items-start">
          <div>
            <span className="bg-indigo-500/30 px-2.5 py-1 rounded-full text-[10px] font-semibold tracking-wider font-mono">GATE TERMINAL</span>
            <h3 className="text-xl font-bold mt-1">Pemindaian QR Absensi</h3>
            <p className="text-xs text-indigo-200 mt-1">Gunakan Kamera Smartphone Anda atau gunakan Mesin Simulasi untuk mengirim notifikasi Whatsapp/SMS otomatis.</p>
          </div>
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-2.5 bg-white/10 hover:bg-white/20 active:scale-95 rounded-xl transition text-white"
            title={soundEnabled ? 'Matikan Suara' : 'Aktifkan Suara'}
          >
            {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Main Panel grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Left Side: Real Camera View Finder */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5 flex flex-col items-center shadow-sm">
          <div className="w-full flex justify-between items-center mb-4">
            <h4 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-indigo-600" />
              <span>Pemindai Lensa Kamera</span>
            </h4>
            <span className="flex items-center gap-1.5">
              <span className={`w-2.5 h-2.5 rounded-full ${isCameraActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`}></span>
              <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-tight">{isCameraActive ? 'Kamera Aktif' : 'Nonaktif'}</span>
            </span>
          </div>

          {/* Area Viewfinder Mock / Real camera wrapper */}
          <div className="relative w-full aspect-square max-w-[280px] bg-slate-900 rounded-2xl overflow-hidden flex flex-col items-center justify-center text-slate-400 border border-slate-800">
            {isCameraActive ? (
              <>
                {/* HTML5 Qr Code hooks on this ID */}
                <div id={qrReaderId} className="w-full h-full object-cover"></div>
                {/* Custom Overlay Scanning Line */}
                <div className="absolute inset-x-4 h-0.5 bg-indigo-500 animate-scan pointer-events-none z-10"></div>
                <div className="absolute inset-4 border-2 border-indigo-400/50 rounded-xl pointer-events-none z-10 border-dashed"></div>
              </>
            ) : (
              <div className="p-6 text-center flex flex-col items-center">
                <div className="w-16 h-16 bg-slate-800/80 rounded-full flex items-center justify-center mb-3">
                  <QrCode className="w-8 h-8 text-slate-500" />
                </div>
                <p className="text-xs font-semibold text-slate-200">Kamera Nonaktif</p>
                <p className="text-[10px] text-slate-500 mt-1 max-w-[180px]">Aktifkan kamera untuk memindai kartu pelajar secara manual.</p>
              </div>
            )}

            {/* Error notifications or scanning loader */}
            {simulationActive && (
              <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center text-white z-20">
                <div className="w-12 h-12 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin flex items-center justify-center">
                  <span className="text-[10px] text-indigo-400 font-bold">{simProgress}%</span>
                </div>
                <p className="text-xs font-semibold uppercase tracking-widest text-indigo-400 mt-4 animate-pulse">Menghubungkan QR...</p>
                <p className="text-[10px] text-slate-400 mt-1">Memproses ke server data sekolah</p>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="mt-4 p-3 bg-rose-50 border border-rose-100/80 text-rose-700 rounded-xl flex items-start gap-2 text-xs">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-rose-500" />
              <span>{cameraError}</span>
            </div>
          )}

          {/* Action Tools */}
          <div className="w-full grid grid-cols-2 gap-2.5 mt-5">
            <button
              onClick={toggleCamera}
              id="btn-toggle-camera"
              className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl font-semibold text-xs transition-all active:scale-95 ${
                isCameraActive 
                  ? 'bg-slate-200 hover:bg-slate-300 text-slate-700' 
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm font-bold shadow-indigo-100 glow-primary'
              }`}
            >
              {isCameraActive ? (
                <>
                  <CameraOff className="w-4 h-4" />
                  <span>Matikan Kamera</span>
                </>
              ) : (
                <>
                  <Camera className="w-4 h-4" />
                  <span>Mulai Kamera</span>
                </>
              )}
            </button>

            <label className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-xl font-semibold text-xs cursor-pointer transition active:scale-95">
              <Upload className="w-4 h-4" />
              <span>Unggah File QR</span>
              <input 
                type="file" 
                accept="image/*" 
                onChange={handleImageUpload} 
                className="hidden" 
              />
            </label>
          </div>

          <p className="text-[10px] text-slate-400 mt-3 italic text-center">
            *Izin akses kamera diperlukan apabila memindai secara langsung.
          </p>
        </div>

        {/* Right Side: Quick Simulation Workstation & Success Banner */}
        <div className="space-y-4">
          
          {/* Quick Simulation Workstation */}
          <div className="bg-slate-50 rounded-2xl border border-slate-200/60 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                <RefreshCw className="w-4 h-4 text-indigo-600" />
                <span>Konsol Simulasi Scan (Instan)</span>
              </h4>
              <span className="bg-slate-200 text-slate-600 font-bold px-2 py-0.5 rounded-full text-[9px] font-mono">PENGUJI XP</span>
            </div>
            
            <p className="text-xs text-slate-500 mb-4">
              Pilih nama siswa di bawah ini untuk mensimulasikan pemindaian kode QR tanpa kamera fisik. Sangat dianjurkan untuk pengujian cepat!
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                  Nama Siswa / ID Kartu Pelajar
                </label>
                <select
                  value={selectedSimStudent}
                  onChange={(e) => setSelectedSimStudent(e.target.value)}
                  className="w-full text-xs bg-white border border-slate-200 p-2.5 rounded-xl text-slate-700 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="">-- Pilih Siswa Untuk Memindai --</option>
                  {students.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.name} ({student.id} - {student.grade})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                    Override Absensi
                  </label>
                  <select
                    value={simStatusOverride}
                    onChange={(e) => setSimStatusOverride(e.target.value)}
                    className="w-full text-xs bg-white border border-slate-200 p-2 rounded-xl text-slate-700 focus:outline-none"
                  >
                    <option value="auto">Auto (Sesuai Jam Sekolah)</option>
                    <option value="hadir">Dipaksa Hadir (Tepat Waktu)</option>
                    <option value="terlambat">Dipaksa Terlambat</option>
                    <option value="sakit">Sakit</option>
                    <option value="izin">Izin</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                    Catatan Kehadiran
                  </label>
                  <input
                    type="text"
                    value={simNotes}
                    onChange={(e) => setSimNotes(e.target.value)}
                    placeholder="Contoh: Terlambat macet, dll"
                    className="w-full text-xs bg-white border border-slate-200 p-2 rounded-xl text-slate-700 focus:outline-none"
                  />
                </div>
              </div>

              <button
                onClick={triggerSimulation}
                disabled={!selectedSimStudent || simulationActive}
                className={`w-full py-2.5 rounded-xl font-bold text-xs transition duration-200 flex items-center justify-center gap-1.5 ${
                  !selectedSimStudent 
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed' 
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-100 shadow-sm active:scale-95 glow-emerald'
                }`}
              >
                {simulationActive ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Mensimulasikan Sinyal Kartu ({simProgress}%)</span>
                  </>
                ) : (
                  <>
                    <QrCode className="w-4 h-4" />
                    <span>Luncurkan Pemindaian Simulasi</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Success / Warning Scan Result Display Banner */}
          {scanResult && (
            <div className={`p-4 rounded-2xl border transition-all duration-300 flex flex-col ${
              scanResult.success 
                ? 'bg-emerald-50 border-emerald-100 text-emerald-850' 
                : 'bg-rose-50 border-rose-100 text-rose-850'
            }`}>
              <div className="flex gap-3 items-center">
                <div className={`p-2 rounded-xl ${scanResult.success ? 'bg-emerald-500/20 text-emerald-600' : 'bg-rose-500/20 text-rose-600'}`}>
                  {scanResult.success ? (
                    <CheckCircle className="w-6 h-6" />
                  ) : (
                    <AlertCircle className="w-6 h-6" />
                  )}
                </div>
                <div>
                  <h5 className="font-bold text-sm">
                    {scanResult.success ? 'Pemindaian Sukses!' : 'Gagal Memindai ID'}
                  </h5>
                  <p className="text-xs text-slate-600 mt-0.5">{scanResult.message}</p>
                </div>
              </div>

              {scanResult.success && scannedStudent && (
                <div className="mt-3 p-2.5 bg-white/70 rounded-xl border border-emerald-100 flex items-center gap-3">
                  <div className={`w-10 h-10 ${scannedStudent.avatarColor} text-white rounded-lg flex items-center justify-center font-bold text-sm font-mono`}>
                    {scannedStudent.name.charAt(0)}
                  </div>
                  <div className="flex-grow">
                    <p className="text-xs font-bold text-slate-800">{scannedStudent.name}</p>
                    <p className="text-[10px] text-slate-500 font-medium">{scannedStudent.grade} • NIS: {scannedStudent.id}</p>
                  </div>
                  <div>
                    <span className="bg-emerald-100 text-emerald-850 px-2 py-0.5 rounded-full text-[9px] font-mono font-bold tracking-tight uppercase">
                      TERCATAT
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

        </div>
      </div>

      {/* Bottom Section: Check-In Stream & Real-time Parent Notification Log Feed */}
      <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h4 className="font-bold text-slate-800 text-sm">Aliran Check-in Terbaru</h4>
            <p className="text-[11px] text-slate-500 mt-0.5">Siswa yang baru melakukan absen dan notifikasi instan yang dikirim.</p>
          </div>
          <span className="bg-indigo-50 text-indigo-700 font-bold px-2 py-0.5 rounded-md text-[10px] font-mono">SINKRON</span>
        </div>

        {recentLogs.length === 0 ? (
          <div className="text-center py-6 border border-dashed border-slate-100 rounded-xl">
            <Info className="w-6 h-6 text-slate-300 mx-auto mb-2" />
            <p className="text-xs text-slate-400">Belum ada aktivitas absensi hari ini.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto pr-1">
            {recentLogs.slice(0, 5).map((log) => {
              const student = students.find(s => s.id === log.studentId);
              
              // Status badges mapping
              const statusStyles: Record<string, string> = {
                hadir: 'bg-emerald-50 text-emerald-700 border-emerald-150',
                terlambat: 'bg-amber-50 text-amber-700 border-amber-150',
                izin: 'bg-indigo-50 text-indigo-700 border-indigo-150',
                sakit: 'bg-rose-50 text-rose-700 border-rose-150',
              };

              return (
                <div key={log.id} className="py-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full ${student?.avatarColor || 'bg-slate-500'} text-white flex items-center justify-center font-bold text-xs`}>
                      {log.studentName.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-800 leading-none">{log.studentName}</span>
                        <span className="text-[10px] text-slate-400 font-mono">({log.grade})</span>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] text-slate-500 flex items-center gap-1 font-mono">
                          <Clock className="w-3 h-3" />
                          {new Date(log.timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <span className="text-[9px] text-slate-400">via {log.scannerDevice}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${statusStyles[log.status] || 'bg-slate-50 text-slate-600 border-slate-150'}`}>
                      {log.status.toUpperCase()}
                    </span>

                    {log.notifiedParent && (
                      <span className="flex items-center gap-1 bg-green-50 text-green-700 px-2 py-0.5 rounded-full text-[9px] font-bold font-mono">
                        <Send className="w-2.5 h-2.5 text-green-600" />
                        <span>WA DIKIRIM</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
}
