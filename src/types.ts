export type AttendanceStatus = 'hadir' | 'terlambat' | 'izin' | 'sakit' | 'alpa';

export interface Student {
  id: string; // Nomor Induk Siswa (NIS)
  name: string;
  grade: string; // Kelas (e.g., "XA", "XI IPA 1", "XII IPS 3")
  gender: 'L' | 'P';
  parentName: string;
  parentPhone: string; // Nomor Whatsapp/SMS Orang Tua
  photoUrl?: string;
  avatarColor: string; // Warna background untuk avatar in hex/tailwind
  isActive: boolean;
}

export interface AttendanceLog {
  id: string;
  studentId: string;
  studentName: string;
  grade: string;
  timestamp: string; // ISO String
  status: AttendanceStatus;
  notes?: string;
  scannerDevice: string; // "Terminal Utama", "Hp Wali Kelas", "Simulasi QR"
  notifiedParent: boolean;
  notificationId?: string;
}

export interface ParentNotification {
  id: string;
  studentId: string;
  studentName: string;
  parentName: string;
  parentPhone: string;
  timestamp: string; // ISO String
  message: string;
  status: 'pending' | 'sent' | 'delivered' | 'read';
  channel: 'WhatsApp' | 'SMS';
}

export interface AttendanceSettings {
  startTime: string; // "07:00"
  lateTime: string;  // "07:15"
  schoolName: string;
  whatsappGatewayApiKey: string;
}
