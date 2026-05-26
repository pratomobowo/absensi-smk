import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { Student } from '../types';
import { QrCode, Download, Smartphone, Check, UserCircle } from 'lucide-react';

interface StudentCardProps {
  key?: string | number;
  student: Student;
  onSimulateScan?: (studentId: string) => void;
}

export default function StudentCard({ student, onSimulateScan }: StudentCardProps) {
  const [qrSrc, setQrSrc] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    // Generate QR Code containing the student ID (NIS)
    QRCode.toDataURL(
      student.id,
      {
        errorCorrectionLevel: 'H',
        margin: 1,
        width: 250,
        color: {
          dark: '#0f172a', // deep slate
          light: '#ffffff',
        },
      },
      (err, url) => {
        if (!err) {
          setQrSrc(url);
        } else {
          console.error('Failed to generate QR Code:', err);
        }
      }
    );
  }, [student.id]);

  const handleDownload = () => {
    if (!qrSrc) return;
    const link = document.createElement('a');
    link.href = qrSrc;
    link.download = `QR_Absensi_${student.name.replace(/\s+/g, '_')}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const copyId = () => {
    navigator.clipboard.writeText(student.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden flex flex-col hover:shadow-md transition-all duration-300">
      {/* Visual Header representing Student Card Accent colored by gender/avatar */}
      <div className={`p-4 ${student.avatarColor} text-white relative overflow-hidden flex justify-between items-center`}>
        {/* Abstract shapes / watermark */}
        <div className="absolute right-0 top-0 w-24 h-24 bg-white/10 rounded-full translate-x-8 -translate-y-8 blur-sm"></div>
        <div className="z-10">
          <p className="text-[10px] font-mono tracking-widest text-white/80 uppercase font-semibold">KARTU DIGITAL PELAJAR</p>
          <p className="text-sm font-semibold tracking-tight">{student.grade}</p>
        </div>
        <div className="z-10 bg-white/20 p-1.5 rounded-full backdrop-blur-md">
          <span className="text-xs font-mono font-bold tracking-tight">ID: {student.id}</span>
        </div>
      </div>

      <div className="p-5 flex flex-col items-center flex-grow">
        {/* Scan Barcode Mock Container */}
        <div className="relative group p-3 bg-slate-50 rounded-xl border border-dashed border-slate-200 mt-2 flex items-center justify-center">
          {qrSrc ? (
            <img
              src={qrSrc}
              alt={`QR Code ${student.name}`}
              className="w-36 h-36 object-contain rounded-md select-none"
            />
          ) : (
            <div className="w-36 h-36 flex items-center justify-center bg-slate-100 rounded text-slate-400">
              <QrCode className="w-10 h-10 animate-pulse" />
            </div>
          )}
          
          {/* Overlay glow effect */}
          <div className="absolute inset-0 bg-indigo-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300 rounded-xl pointer-events-none"></div>
        </div>

        {/* Name and Grade Information */}
        <div className="text-center mt-4 w-full">
          <h4 className="font-bold text-slate-800 text-base line-clamp-1">{student.name}</h4>
          <p className="text-xs text-slate-500 font-medium flex items-center justify-center gap-1 mt-0.5">
            <span className="bg-slate-100 px-2 py-0.5 rounded-full font-mono text-[11px] font-semibold text-slate-600">NIS: {student.id}</span>
            <span className="text-slate-300">•</span>
            <span className="text-slate-600">{student.gender === 'L' ? 'Laki-laki' : 'Perempuan'}</span>
          </p>
        </div>

        {/* Parental details */}
        <div className="w-full mt-4 pt-3 border-t border-slate-100 flex flex-col gap-1 text-[11px] text-slate-500">
          <div className="flex justify-between">
            <span className="font-medium text-slate-400">Nama Orang Tua:</span>
            <span className="font-semibold text-slate-700 right">{student.parentName}</span>
          </div>
          <div className="flex justify-between">
            <span className="font-medium text-slate-400">WhatsApp Orang Tua:</span>
            <span className="font-mono font-semibold text-slate-700">{student.parentPhone}</span>
          </div>
        </div>
      </div>

      {/* Action buttons integrated beautifully */}
      <div className="p-3 bg-slate-50 border-t border-slate-100 flex gap-2">
        <button
          onClick={handleDownload}
          id={`btn-dl-qr-${student.id}`}
          className="flex-1 flex items-center justify-center gap-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 text-xs py-2 px-1.5 rounded-xl font-semibold transition-all shadow-sm active:scale-95"
          title="Download Kode QR"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Simpan QR</span>
        </button>

        {onSimulateScan && (
          <button
            onClick={() => onSimulateScan(student.id)}
            id={`btn-sim-qr-${student.id}`}
            className="flex-1 flex items-center justify-center gap-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs py-2 px-1.5 rounded-xl font-bold transition-all shadow-sm active:scale-95 glow-primary"
            title="Kirim ke Pemindah Masuk"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Pindai Absen</span>
          </button>
        )}
      </div>
    </div>
  );
}
