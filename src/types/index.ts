import { Document } from 'mongoose';

// User types
export type UserType = 'student' | 'faculty';

// Student interface
export interface IStudent extends Document {
  name: string;
  enroll_id: string;
  password: string;
  face_token?: string;
  attendance_history: string[]; // Array of attendance log IDs
  createdAt: Date;
  updatedAt: Date;
}

// Faculty interface
export interface IFaculty extends Document {
  name: string;
  employee_id: string;
  password: string;
  class_sessions: string[]; // Array of session IDs
  createdAt: Date;
  updatedAt: Date;
}

// Attendance Log interface
export interface IAttendanceLog extends Document {
  date_time: Date;
  student_id: string;
  faculty_id: string;
  subject: string;
  period?: string;
  status: 'Present' | 'Absent';
  session_id: string;
  marked_by_face_recognition: boolean;
  confidence_score?: number;
  createdAt: Date;
  updatedAt: Date;
}

// Authentication types
export interface LoginCredentials {
  id: string; // enrollment_id or employee_id
  password: string;
  userType: UserType;
}

export interface RegisterData {
  name: string;
  id: string; // enrollment_id or employee_id
  password: string;
  userType: UserType;
  face_token?: string; // Only for students
}

// Session types
export interface AttendanceSession {
  id: string;
  faculty_id: string;
  faculty_name: string;
  subject: string;
  start_time: Date;
  end_time?: Date;
  is_active: boolean;
  attendees: {
    student_id: string;
    student_name: string;
    marked_at: Date;
  }[];
}

// FaceIO types
export interface FaceIOResult {
  facialId: string;
  timestamp: number;
  details: {
    age: number;
    gender: string;
    mood: string;
  };
}

// API Response types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

// Dashboard data types
export interface StudentDashboardData {
  profile: {
    name: string;
    enroll_id: string;
    face_registered: boolean;
  };
  attendance_summary: {
    total_sessions: number;
    present_count: number;
    absent_count: number;
    attendance_percentage: number;
  };
  recent_attendance: {
    date: string;
    status: 'Present' | 'Absent';
    faculty_name: string;
  }[];
}

export interface FacultyDashboardData {
  profile: {
    name: string;
    employee_id: string;
  };
  session_summary: {
    total_sessions: number;
    active_session: AttendanceSession | null;
  };
  recent_sessions: {
    date: string;
    student_count: number;
    duration: string;
  }[];
}
