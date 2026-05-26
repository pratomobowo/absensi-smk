import React, { useState, useMemo } from 'react';
import { ParentNotification, Student } from '../types';
import { 
  MessageSquare, 
  Send, 
  Smartphone, 
  Wifi, 
  Battery, 
  Eye, 
  CheckCheck,
  Search,
  BellRing,
  ExternalLink,
  Bot,
  Sliders,
  Settings
} from 'lucide-react';

interface NotificationCenterProps {
  notifications: ParentNotification[];
  students: Student[];
  onSendManualNotification: (studentId: string, text: string) => void;
}

export default function NotificationCenter({ notifications, students, onSendManualNotification }: NotificationCenterProps) {
  const [activeParentPhoneId, setActiveParentPhoneId] = useState<string>('');
  const [manualText, setManualText] = useState<string>('');
  const [selectedStudentForManual, setSelectedStudentForManual] = useState<string>('');
  const [searchParent, setSearchParent] = useState<string>('');

  // Auto-select first student as default phone view if none selected
  const activeStudent = useMemo(() => {
    if (activeParentPhoneId) {
      return students.find(s => s.id === activeParentPhoneId) || students[0];
    }
    return students[0];
  }, [students, activeParentPhoneId]);

  // Messages for the active simulated phone
  const activePhoneMessages = useMemo(() => {
    return notifications
      .filter(notif => notif.studentId === activeStudent.id)
      .sort((a,b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  }, [notifications, activeStudent]);

  // General log of notifications
  const filteredNotifications = useMemo(() => {
    return notifications.filter(n => {
      return n.studentName.toLowerCase().includes(searchParent.toLowerCase()) || 
             n.parentName.toLowerCase().includes(searchParent.toLowerCase()) ||
             n.parentPhone.includes(searchParent);
    }).sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [notifications, searchParent]);

  const triggerManualSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentForManual || !manualText.trim()) return;
    onSendManualNotification(selectedStudentForManual, manualText);
    setManualText('');
  };

  const handlePredefinedMessage = (type: 'masuk' | 'terlambat' | 'pulang') => {
    const std = students.find(s => s.id === selectedStudentForManual);
    if (!std) return;

    const time = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

    if (type === 'masuk') {
      setManualText(`Yth. Bpk/Ibu ${std.parentName}, menginfokan bahwa siswa ${std.name} (${std.grade}) telah melakukan absensi MASUK pada pukul ${time} dengan status HADIR. Terima kasih.`);
    } else if (type === 'terlambat') {
      setManualText(`Yth. Bpk/Ibu ${std.parentName}, dengan ini kami melaporkan bahwa siswa ${std.name} (${std.grade}) melakukan absensi MASUK Terlambat pada pukul ${time}. Mohon bimbingan dan kerja samanya.`);
    } else if (type === 'pulang') {
      setManualText(`Yth. Bpk/Ibu ${std.parentName}, menginfokan bahwa siswa ${std.name} (${std.grade}) telah melakukan absensi PULANG pada pukul ${time}. Siswa meninggalkan lingkungan sekolah. Terima kasih.`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

      {/* Left Column: Notification Log & Quick Template (8 Cols) */}
      <div className="lg:col-span-7 space-y-6">
        
        {/* API Gateway Configuration Summary */}
        <div className="bg-slate-50 border border-slate-200/60 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <div className="p-2 bg-emerald-100 text-emerald-700 rounded-xl">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] bg-emerald-50 text-emerald-800 font-bold px-1.5 py-0.5 rounded font-mono uppercase">WhatsApp API GATEWAY</span>
              <h5 className="font-bold text-xs text-slate-800 mt-1">Status Koneksi Gateway Orang Tua</h5>
              <p className="text-[11px] text-slate-500 mt-0.5">Menggunakan Webhook Integration Terenkripsi • Pengiriman 0.8 Detik.</p>
            </div>
          </div>
          <span className="self-start md:self-auto bg-green-50 text-green-700 font-bold px-2.5 py-1 rounded-full text-[10px] tracking-tight flex items-center gap-1">
            <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-ping"></span>
            CONNECTED (SIMULASI)
          </span>
        </div>

        {/* Manual notification dispatcher form */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
          <h4 className="font-bold text-slate-800 text-sm mb-4 flex items-center gap-1.5">
            <MessageSquare className="w-4.5 h-4.5 text-indigo-600" />
            <span>Kirim Notifikasi Manual / Broadcast Orang Tua</span>
          </h4>

          <form onSubmit={triggerManualSend} className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                Pilih Penerima (Orang Tua Siswa)
              </label>
              <select
                value={selectedStudentForManual}
                onChange={(e) => {
                  setSelectedStudentForManual(e.target.value);
                  setManualText(''); // Reset text when student changes
                }}
                className="w-full text-xs bg-slate-50 hover:bg-slate-100 border border-slate-200 p-2.5 rounded-xl text-slate-700 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                required
              >
                <option value="">-- Hubungkan ke Kontak Orang Tua --</option>
                {students.map(s => (
                  <option key={s.id} value={s.id}>
                    Ortu dari: {s.name} ({s.parentName} - {s.parentPhone})
                  </option>
                ))}
              </select>
            </div>

            {selectedStudentForManual && (
              <div className="space-y-3">
                {/* Predefined message templates helper */}
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => handlePredefinedMessage('masuk')}
                    className="flex-shrink-0 text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-2.5 py-1.5 rounded-lg transition"
                  >
                    Template Hadir Masuk
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePredefinedMessage('terlambat')}
                    className="flex-shrink-0 text-[10px] bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold px-2.5 py-1.5 rounded-lg transition border border-amber-200/50"
                  >
                    Template Terlambat
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePredefinedMessage('pulang')}
                    className="flex-shrink-0 text-[10px] bg-slate-150 hover:bg-slate-200 text-slate-700 font-bold px-2.5 py-1.5 rounded-lg transition"
                  >
                    Template Pulang
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Konten Isi Pesan WhatsApp
                  </label>
                  <textarea
                    rows={3}
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    placeholder="Tulis pesan resmi sekolah..."
                    className="w-full text-xs bg-slate-50 border border-slate-100 p-3 rounded-xl text-slate-755 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
                    required
                  ></textarea>
                </div>

                <button
                  type="submit"
                  id="btn-send-manual-notif"
                  disabled={!manualText.trim()}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-4 rounded-xl text-xs transition duration-200 flex items-center justify-center gap-1.5 shadow-sm active:scale-95 shadow-indigo-100/45"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Kirim Pesan WhatsApp Real-Time</span>
                </button>
              </div>
            )}
          </form>
        </div>

        {/* Central Dispatch Logs Ledger */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 mb-4">
            <div>
              <h4 className="font-bold text-slate-800 text-sm">Log Pengiriman Notifikasi Kehadiran</h4>
              <p className="text-[11px] text-slate-400 mt-0.5">Daftar pesan konfirmasi absensi yang masuk ke nomor WhatsApp Orang Tua.</p>
            </div>
            
            {/* Search Input Filter */}
            <div className="relative">
              <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={searchParent}
                onChange={(e) => setSearchParent(e.target.value)}
                placeholder="Cari Penerima/Pesan..."
                className="pl-8 pr-2 py-1 text-[11px] bg-slate-55 focus:bg-white border border-slate-150 rounded-xl focus:outline-none w-full sm:w-44 text-slate-700 font-medium"
              />
            </div>
          </div>

          <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
            {filteredNotifications.length === 0 ? (
              <div className="text-center py-8 border border-dashed border-slate-100 rounded-xl">
                <BellRing className="w-5 h-5 text-slate-300 mx-auto mb-1.5" />
                <p className="text-xs text-slate-400 font-semibold">Belum mengirim pesan notifikasi.</p>
              </div>
            ) : (
              filteredNotifications.map((notif) => {
                const statusBadges: Record<string, React.ReactNode> = {
                  read: (
                    <span className="flex items-center gap-1.5 text-[9px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-100">
                      <CheckCheck className="w-3 h-3 text-indigo-500" />
                      <span>DIBACA</span>
                    </span>
                  ),
                  delivered: (
                    <span className="flex items-center gap-1.5 text-[9px] font-bold text-green-700 bg-green-50 px-2 py-0.5 rounded-full border border-green-100">
                      <CheckCheck className="w-3 h-3 text-slate-400" />
                      <span>TERKIRIM</span>
                    </span>
                  ),
                  sent: (
                    <span className="flex items-center gap-1.5 text-[9px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                      <span>TERKIRIM GATEWAY</span>
                    </span>
                  ),
                };

                return (
                  <div key={notif.id} className="p-3.5 bg-slate-50/50 hover:bg-slate-50 border border-slate-100 rounded-xl transition flex flex-col md:flex-row gap-3 justify-between items-start">
                    
                    <div className="space-y-1.5 flex-grow">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-xs text-slate-800">{notif.parentName}</span>
                        <span className="text-[10px] text-slate-450 font-mono">({notif.parentPhone})</span>
                        <span className="text-[10px] text-slate-300">•</span>
                        <span className="text-[10px] text-slate-600 font-semibold">Ortu {notif.studentName}</span>
                      </div>
                      <p className="text-[11px] text-slate-700 font-medium leading-relaxed max-w-xl">
                        {notif.message}
                      </p>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {new Date(notif.timestamp).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>

                    <div className="flex md:flex-col gap-2 items-end justify-between w-full md:w-auto mt-2 md:mt-0 flex-flow">
                      {statusBadges[notif.status] || (
                        <span className="text-[9px] bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full">Diproses</span>
                      )}
                      
                      <button
                        onClick={() => setActiveParentPhoneId(notif.studentId)}
                        className="text-[10px] hover:text-indigo-600 text-slate-500 font-bold flex items-center gap-1 transition focus:outline-none"
                      >
                        <Smartphone className="w-3 h-3" />
                        <span>Lihat Visual HP</span>
                      </button>
                    </div>

                  </div>
                );
              })
            )}
          </div>
        </div>

      </div>

      {/* Right Column: Immersive Parent Phone Simulator (5 Cols) */}
      <div className="lg:col-span-5">
        
        <div className="sticky top-6">
          <div className="flex justify-between items-center mb-3">
            <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-sky-600" />
              <span>Simulasi Visual HP Orang Tua ({activeStudent.parentName})</span>
            </span>
            
            {/* Quick Switch Select to inspect various parent feeds */}
            <select
              value={activeParentPhoneId}
              onChange={(e) => setActiveParentPhoneId(e.target.value)}
              className="text-[10.5px] font-semibold bg-white border border-slate-200 py-1 px-2.5 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-500 text-slate-700"
            >
              {students.map((sys) => (
                <option key={sys.id} value={sys.id}>🧑 Ortu: {sys.name}</option>
              ))}
            </select>
          </div>

          {/* iPhone/Smartphone UI Simulated Frame */}
          <div className="w-full max-w-[310px] mx-auto bg-slate-950 p-2.5 rounded-[40px] shadow-2xl border-4 border-slate-800 overflow-hidden relative glow-primary">
            {/* Speaker & Sensor Bezel */}
            <div className="absolute top-4 left-1/2 -translate-x-1/2 w-28 h-4 bg-slate-950 rounded-full z-20 flex justify-center items-center">
              <div className="w-10 h-1 bg-slate-800 rounded-full"></div>
            </div>

            {/* Inner screen container mock */}
            <div className="bg-[#efeae2] rounded-[32px] overflow-hidden aspect-[9/18] relative flex flex-col pt-4">
              
              {/* Telephone Status Bar */}
              <div className="px-5 py-1.5 bg-[#075e54] text-white flex justify-between items-center text-[9px] font-sans font-semibold tracking-wide">
                <span>07:15 AM</span>
                <div className="flex items-center gap-1">
                  <Wifi className="w-2.5 h-2.5" />
                  <span className="font-mono text-[8px]">LTE</span>
                  <Battery className="w-3 h-3" />
                </div>
              </div>

              {/* Chat Thread Header bar (WhatsApp-like color style) */}
              <div className="px-3 py-2 bg-[#075e54] text-white flex items-center gap-1.5 border-b border-[#054c44]">
                <div className="w-7 h-7 bg-white/20 rounded-full flex items-center justify-center font-bold text-xs">
                  🏫
                </div>
                <div>
                  <h5 className="font-bold text-[10.5px] leading-tight">SMK Bintang Nusantara</h5>
                  <p className="text-[8px] text-emerald-100 font-medium whitespace-nowrap">Akun Resmi Sekolah • Online</p>
                </div>
              </div>

              {/* Custom Chat Bubble messages layout (green & whites) */}
              <div className="p-3.5 flex-grow overflow-y-auto space-y-3 flex flex-col justify-end text-[10.5px] bg-[#efeae2] relative min-h-[300px]">
                {/* Background WhatsApp icon pattern placeholder */}
                <div className="absolute inset-0 opacity-5 flex items-center justify-center pointer-events-none text-slate-800 font-bold font-mono text-[100px]">
                  WA
                </div>

                {activePhoneMessages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center text-center py-6 text-slate-400 font-medium z-10 w-full mb-10">
                    <MessageSquare className="w-7 h-7 text-slate-350 opacity-50 mb-1" />
                    <p className="text-[10px] font-bold text-slate-500">Belum ada pesan</p>
                    <p className="text-[8.5px] text-slate-400 mt-0.5">Coba scan QR siswa di tab "Scan QR" untuk melihat pesan masuk ke HP ini secara otomatis!</p>
                  </div>
                ) : (
                  activePhoneMessages.map((msg, index) => (
                    <div key={msg.id} className="bg-white rounded-lg p-2.5 rounded-tl-none mr-8 shadow-sm flex flex-col text-slate-800 z-10 border border-slate-200/50 max-w-[210px] self-start relative">
                      {/* Little decorative bubble wedge */}
                      <div className="absolute -left-1.5 top-0 w-0 h-0 border-t-[8px] border-t-white border-l-[8px] border-l-transparent"></div>
                      
                      <p className="leading-tight font-medium break-words text-[10px] text-slate-705">
                        {msg.message}
                      </p>
                      
                      <div className="self-end flex items-center gap-1 mt-1 text-[7.5px] text-slate-400 font-mono">
                        <span>
                          {new Date(msg.timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {msg.status === 'read' ? (
                          <CheckCheck className="w-2.5 h-2.5 text-indigo-500" />
                        ) : msg.status === 'delivered' ? (
                          <CheckCheck className="w-2.5 h-2.5 text-slate-350" />
                        ) : null}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Chat Text Input field Mock */}
              <div className="p-2 bg-[#f0f0f0] border-t border-slate-200 flex items-center gap-1">
                <div className="flex-grow bg-white px-2.5 py-1.5 rounded-full text-[9px] text-slate-400 font-sans border border-slate-200">
                  Ketik tanggapan izin / keterlambatan...
                </div>
                <div className="w-6 h-6 bg-[#075e54] text-white rounded-full flex items-center justify-center text-[10px] shadow-sm cursor-not-allowed">
                  ➜
                </div>
              </div>

            </div>
          </div>
          
          <div className="bg-slate-50 border border-slate-150 p-3 rounded-2xl mt-4 max-w-[310px] mx-auto">
            <p className="text-[10px] text-slate-500 leading-normal flex gap-1.5 items-start">
              <Eye className="w-4 h-4 text-indigo-600 mt-0.5 flex-shrink-0" />
              <span>
                <strong>Tip Pengujian:</strong> Panel HP ini secara aktif menyegarkan pesan yang terkirim saat absensi diproses. Bukalah tab "Scan QR", lakukan simulasi absen terhadap <strong>{activeStudent.name}</strong>, lalu kembalilah ke tab ini untuk menyaksikannya mendarat secara instan!
              </span>
            </p>
          </div>

        </div>

      </div>

    </div>
  );
}
