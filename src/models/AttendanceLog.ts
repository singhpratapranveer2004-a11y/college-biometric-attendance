import mongoose, { Schema, Model } from 'mongoose';
import { IAttendanceLog } from '@/types';

const AttendanceLogSchema: Schema = new Schema({
  date_time: {
    type: Date,
    required: [true, 'Date and time is required'],
    default: Date.now
  },
  student_id: {
    type: Schema.Types.ObjectId,
    ref: 'Student',
    required: [true, 'Student ID is required']
  },
  faculty_id: {
    type: Schema.Types.ObjectId,
    ref: 'Faculty',
    required: [true, 'Faculty ID is required']
  },
  subject: {
    type: String,
    required: [true, 'Subject is required'],
    trim: true
  },
  period: {
    type: String,
    default: 'Regular'
  },
  status: {
    type: String,
    enum: ['Present', 'Absent'],
    required: [true, 'Attendance status is required'],
    default: 'Present'
  },
  session_id: {
    type: String,
    required: [true, 'Session ID is required']
  },
  marked_by_face_recognition: {
    type: Boolean,
    default: false
  },
  confidence_score: {
    type: Number,
    default: null
  }
}, {
  timestamps: true
});

// Compound index for efficient queries
AttendanceLogSchema.index({ student_id: 1, date_time: -1 });
AttendanceLogSchema.index({ faculty_id: 1, date_time: -1 });
AttendanceLogSchema.index({ session_id: 1 });

// Ensure only one attendance record per student per session
AttendanceLogSchema.index(
  { student_id: 1, session_id: 1 },
  { unique: true, partialFilterExpression: { session_id: { $ne: null } } }
);

const AttendanceLog: Model<IAttendanceLog> = mongoose.models.AttendanceLog || mongoose.model<IAttendanceLog>('AttendanceLog', AttendanceLogSchema);

export default AttendanceLog;
