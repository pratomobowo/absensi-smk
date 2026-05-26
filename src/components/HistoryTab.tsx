import React, { useState, useMemo } from 'react';
import { Student, AttendanceLog, AttendanceStatus } from '../types';
import { 
  Search, 
  Filter, 
  Calendar as CalendarIcon, 
  FileSpreadsheet, 
  Printer, 
  CheckCircle,
  AlertTriangle,
  Clock,
  Briefcase,
  Skull,
  TrendingUp,
  X,
  FileText
} from 'lucide-react';

interface HistoryTabProps {
  logs: AttendanceLog[];
  students: Student[];
}

export default function HistoryTab({ logs, students }: HistoryTabProps) {
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedGrade, setSelectedGrade] = useState<string>('semua');
  const [selectedStatus, setSelectedStatus] = useState<string>('semua');
  const [selectedDateFilter, setSelectedDateFilter] = useState<string>('semua'); // "semua" | "hari-ini" | "kemarin"

  // Distinct grades for filter dropdown
  const uniqueGrades = useMemo(() => {
    const grades = students.map(s => s.grade);
    return ['semua', ...Array.from(new Set(grades))];
  }, [students]);

  // Pre-calculate aggregate stats
  const stats = useMemo(() => {
    let statsAccumulator = {
      hadir: 0,
      terlambat: 0,
      izin: 0,
      sakit: 0,
      alpa: 0,
    };

    logs.forEach(log => {
      if (statsAccumulator.hasOwnProperty(log.status)) {
        statsAccumulator[log.status as keyof typeof statsAccumulator]++;
      }
    });

    const total = logs.length || 1;
    const rate = Math.round(((statsAccumulator.hadir + statsAccumulator.terlambat) / total) * 100);

    return {
      ...statsAccumulator,
      attendanceRate: isNaN(rate) ? 0 : rate,
      totalCount: logs.length
    };
  }, [logs]);

  // Filters calculation
  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      // 1. Search name or id
      const matchesSearch = log.studentName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            log.studentId.includes(searchTerm);
      
      // 2. Class grade filter
      const matchesGrade = selectedGrade === 'semua' || log.grade === selectedGrade;

      // 3. Status filter
      const matchesStatus = selectedStatus === 'semua' || log.status === selectedStatus;

      // 4. Date filter
      let matchesDate = true;
      const logDate = new Date(log.timestamp);
      const today = new Date();
      const yesterday = new Date();
      yesterday.setDate(today.getDate() - 1);

      if (selectedDateFilter === 'hari-ini') {
        matchesDate = logDate.toDateString() === today.toDateString();
      } else if (selectedDateFilter === 'kemarin') {
        matchesDate = logDate.toDateString() === yesterday.toDateString();
      }

      return matchesSearch && matchesGrade && matchesStatus && matchesDate;
    }).sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [logs, searchTerm, selectedGrade, selectedStatus, selectedDateFilter]);

  // Mock export sequence
  const handleExportCSV = () => {
    const headers = ['ID Log', 'ID Siswa (NIS)', 'Nama Siswa', 'Kelas', 'Waktu Tap', 'Status Kehadiran', 'Catatan', 'Notifikasi Orang Tua'];
    const rows = filteredLogs.map(log => [
      log.id,
      log.studentId,
      log.studentName,
      log.grade,
      new Date(log.timestamp).toLocaleString('id-ID'),
      log.status.toUpperCase(),
      log.notes || '-',
      log.notifiedParent ? 'Berhasil Terkirim (WA)' : 'Tidak Tersedia'
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.href = encodedUri;
    link.setAttribute("download", `Laporan_Absensi_Sekolah_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link); // Required for FF
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      
      {/* Visual Analytics Box */}
      <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
        <h4 className="font-bold text-slate-800 text-sm mb-4 flex items-center gap-1.5">
          <TrendingUp className="w-4.5 h-4.5 text-indigo-600" />
          <span>Statistik Kehadiran Sekolah (Keaktifan)</span>
        </h4>
        
        {/* Ring Indicators & Rates */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
          
          <div className="bg-emerald-50/60 p-4 rounded-xl border border-emerald-100/50 flex flex-col items-center text-center">
            <CheckCircle className="w-5 h-5 text-emerald-600 mb-1" />
            <span className="text-xl font-bold font-mono text-emerald-700">{stats.hadir}</span>
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-tight mt-1">Hadir Tepat</span>
          </div>

          <div className="bg-amber-50/60 p-4 rounded-xl border border-amber-100/50 flex flex-col items-center text-center">
            <Clock className="w-5 h-5 text-amber-600 mb-1" />
            <span className="text-xl font-bold font-mono text-amber-700">{stats.terlambat}</span>
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-tight mt-1">Terlambat</span>
          </div>

          <div className="bg-indigo-50/60 p-4 rounded-xl border border-indigo-100/50 flex flex-col items-center text-center">
            <Briefcase className="w-5 h-5 text-indigo-600 mb-1" />
            <span className="text-xl font-bold font-mono text-indigo-700">{stats.izin}</span>
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-tight mt-1">Izin</span>
          </div>

          <div className="bg-rose-50/60 p-4 rounded-xl border border-rose-100/50 flex flex-col items-center text-center">
            <AlertTriangle className="w-5 h-5 text-rose-600 mb-1" />
            <span className="text-xl font-bold font-mono text-rose-700">{stats.sakit}</span>
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-tight mt-1">Sakit</span>
          </div>

          <div className="col-span-2 sm:col-span-1 bg-indigo-900 text-white p-4 rounded-xl flex flex-col items-center justify-center text-center shadow-inner relative overflow-hidden">
            <div className="absolute top-0 right-0 w-8 h-8 bg-white/5 rounded-full -translate-y-2 translate-x-2"></div>
            <span className="text-2xl font-black font-mono leading-none">{stats.attendanceRate}%</span>
            <span className="text-[9px] uppercase font-bold text-indigo-200 mt-2 tracking-tight">Rasio Hadir</span>
          </div>

        </div>

        {/* Custom SVG Line Chart representation of school attendance - Elegant and 100% resilient */}
        <div className="mt-5 pt-5 border-t border-slate-100">
          <div className="flex justify-between items-center mb-3">
            <span className="text-xs font-bold text-slate-700">Grafik Trend Partisipasi Kehadiran Harian</span>
            <span className="text-[10px] text-slate-400 bg-slate-50 px-2 py-0.5 rounded font-mono">2 OPERATOR ACTIVE</span>
          </div>
          
          <div className="h-[120px] w-full flex items-end">
            {/* SVG implementation */}
            <svg viewBox="0 0 500 120" className="w-full h-full text-indigo-600">
              <defs>
                <linearGradient id="gradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgb(79, 70, 229)" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="rgb(79, 70, 229)" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              {/* Grid Lines */}
              <line x1="0" y1="20" x2="500" y2="20" stroke="#f1f5f9" strokeWidth="1" />
              <line x1="0" y1="60" x2="500" y2="60" stroke="#f1f5f9" strokeWidth="1" />
              <line x1="0" y1="100" x2="500" y2="100" stroke="#f1f5f9" strokeWidth="1" />

              {/* Area path */}
              <path
                d="M 10 100 L 10 40 Q 120 15 250 55 T 490 30 L 490 100 Z"
                fill="url(#gradient)"
                stroke="none"
              />

              {/* Actual Line vector */}
              <path
                d="M 10 40 Q 120 15 250 55 T 490 30"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              />

              {/* Data Node Dots */}
              <circle cx="10" cy="40" r="4.5" className="fill-indigo-800 stroke-white" strokeWidth="1.5" />
              <circle cx="120" cy="24" r="4.5" className="fill-indigo-800 stroke-white" strokeWidth="1.5" />
              <circle cx="250" cy="55" r="4.5" className="fill-indigo-800 stroke-white" strokeWidth="1.5" />
              <circle cx="370" cy="42" r="4.5" className="fill-indigo-800 stroke-white" strokeWidth="1.5" />
              <circle cx="490" cy="30" r="4.5" className="fill-emerald-600 stroke-white" strokeWidth="1.5" />

              {/* Days labels */}
              <text x="10" y="117" className="fill-slate-400 font-mono text-[8px] font-bold">SENIN</text>
              <text x="120" y="117" className="fill-slate-400 font-mono text-[8px] font-bold">SELASA</text>
              <text x="250" y="117" className="fill-slate-400 font-mono text-[8px] font-bold">RABU</text>
              <text x="375" y="117" className="fill-slate-400 font-mono text-[8px] font-bold">KAMIS</text>
              <text x="470" y="117" className="fill-emerald-600 font-mono text-[8px] font-bold">HARI INI</text>
            </svg>
          </div>
        </div>

      </div>

      {/* Complex Filter Control Board */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm space-y-3.5">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
          <span className="text-xs font-bold text-slate-800 flex items-center gap-1">
            <Filter className="w-4 h-4 text-indigo-600" />
            <span>Penyaring Data Absensi</span>
          </span>
          
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCSV}
              id="btn-export-csv"
              className="px-3 py-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition rounded-xl text-xs font-bold flex items-center gap-1 active:scale-95 border border-indigo-200/50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Ekspor CSV</span>
            </button>
            <button
              onClick={handlePrint}
              id="btn-print-logs"
              className="px-3 py-1.5 bg-slate-55 hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-xl text-xs font-bold flex items-center gap-1 active:scale-95 transition"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Rekap</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
          {/* Keyword Search field */}
          <div className="relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari Nama / NIS..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 focus:bg-white border border-slate-100 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-700 font-medium"
            />
            {searchTerm && (
              <button 
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-2.5 p-0.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Grade filter */}
          <div>
            <select
              value={selectedGrade}
              onChange={(e) => setSelectedGrade(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-100 rounded-xl text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="semua">Semua Kelas</option>
              {uniqueGrades.filter(g => g !== 'semua').map(grade => (
                <option key={grade} value={grade}>Kelas {grade}</option>
              ))}
            </select>
          </div>

          {/* Status filtering selection */}
          <div>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-100 rounded-xl text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="semua">Semua Status</option>
              <option value="hadir">HADIR (Tepat Waktu)</option>
              <option value="terlambat">TERLAMBAT</option>
              <option value="izin">IZIN</option>
              <option value="sakit">SAKIT</option>
              <option value="alpa">ALPA</option>
            </select>
          </div>

          {/* Date Picker simulator shortcut */}
          <div>
            <select
              value={selectedDateFilter}
              onChange={(e) => setSelectedDateFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-100 rounded-xl text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="semua">Semua Tanggal</option>
              <option value="hari-ini">Hari Ini</option>
              <option value="kemarin">Kemarin</option>
            </select>
          </div>

        </div>
      </div>

      {/* Main Datatable */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/60 border-b border-slate-100 text-slate-400 font-semibold text-[10px] uppercase tracking-wider font-mono">
                <th className="py-3 px-4">Siswa / NIS</th>
                <th className="py-3 px-4">Kelas</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Tap Log</th>
                <th className="py-3 px-4">Alat Perekam</th>
                <th className="py-3 px-4 text-right">Laporan Ortu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-10">
                    <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-xs font-semibold text-slate-450">Tidak ada log absensi yang cocok dengan filter.</p>
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const student = students.find(s => s.id === log.studentId);
                  
                  const statusColors: Record<string, string> = {
                    hadir: 'text-emerald-700 bg-emerald-50 border-emerald-100',
                    terlambat: 'text-amber-700 bg-amber-50 border-amber-100',
                    izin: 'text-indigo-700 bg-indigo-50 border-indigo-100',
                    sakit: 'text-rose-700 bg-rose-50 border-rose-100',
                    alpa: 'text-slate-700 bg-slate-100 border-slate-200'
                  };

                  return (
                    <tr key={log.id} className="hover:bg-slate-50/40 transition">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold ${student?.avatarColor || 'bg-slate-400'}`}>
                            {log.studentName.charAt(0)}
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-800 leading-tight">{log.studentName}</p>
                            <p className="text-[10px] text-slate-450 font-mono font-medium leading-none mt-1">NIS: {log.studentId}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold text-slate-600">
                        {log.grade}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${statusColors[log.status] || 'text-slate-600 bg-slate-50'}`}>
                          {log.status.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-xs font-semibold text-slate-700">
                          {new Date(log.timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                        </div>
                        <div className="text-[9px] text-slate-400 font-mono">
                          {new Date(log.timestamp).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[10px] font-medium text-slate-500">
                        {log.scannerDevice}
                        {log.notes && (
                          <p className="text-[9px] text-amber-600 italic font-semibold max-w-[120px] truncate" title={log.notes}>
                            "{log.notes}"
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {log.notifiedParent ? (
                          <span className="inline-flex items-center gap-1 text-[9px] font-mono font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                            Terkirim (WA)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[9px] font-mono font-bold text-slate-400 bg-slate-55 px-2 py-0.5 rounded-full">
                            Tanpa Notif
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="p-3 bg-slate-50 border-t border-slate-100 flex justify-between items-center text-[10px] text-slate-500 font-medium">
          <span>Menampilkan {filteredLogs.length} dari {logs.length} total baris</span>
          <span>Waktu Sistem: {new Date().toLocaleDateString('id-ID')}</span>
        </div>
      </div>

    </div>
  );
}
