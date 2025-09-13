import mongoose, { Schema, Model } from 'mongoose';
import { Document } from 'mongoose';

// Timetable entry interface
export interface ITimetableEntry extends Document {
  student_id: mongoose.Types.ObjectId;
  day: string; // Monday, Tuesday, etc.
  time: string; // 09:00-10:00 or similar format
  subject: string; // Subject/course name
  faculty?: string; // Faculty/teacher name (optional)
  room?: string; // Room/venue (optional)
  period?: string; // Period number or name (optional)
  duration?: number; // Duration in minutes (optional)
  created_at: Date;
  updated_at: Date;
}

// Timetable entry schema
const TimetableEntrySchema: Schema = new Schema({
  student_id: {
    type: Schema.Types.ObjectId,
    ref: 'Student',
    required: [true, 'Student ID is required'],
    index: true // Index for faster queries
  },
  day: {
    type: String,
    required: [true, 'Day is required'],
    enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    trim: true
  },
  time: {
    type: String,
    required: [true, 'Time is required'],
    trim: true,
    // Validate time format (flexible to support various formats)
    validate: {
      validator: function(v: string) {
        // Accept formats like: 09:00-10:00, 9:00 AM - 10:00 AM, etc.
        return /^[\d]{1,2}:[\d]{2}(\s?(AM|PM))?\s?[-–]\s?[\d]{1,2}:[\d]{2}(\s?(AM|PM))?$/i.test(v) ||
               /^[\d]{1,2}:[\d]{2}(\s?(AM|PM))?$/i.test(v);
      },
      message: 'Invalid time format. Use formats like 09:00-10:00 or 9:00 AM'
    }
  },
  subject: {
    type: String,
    required: [true, 'Subject is required'],
    trim: true,
    maxlength: [100, 'Subject name must be less than 100 characters']
  },
  faculty: {
    type: String,
    trim: true,
    default: 'TBD',
    maxlength: [50, 'Faculty name must be less than 50 characters']
  },
  room: {
    type: String,
    trim: true,
    default: 'TBD',
    maxlength: [20, 'Room number must be less than 20 characters']
  },
  period: {
    type: String,
    trim: true,
    maxlength: [10, 'Period must be less than 10 characters']
  },
  duration: {
    type: Number,
    min: [15, 'Duration must be at least 15 minutes'],
    max: [480, 'Duration cannot exceed 8 hours']
  }
}, {
  timestamps: {
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  }
});

// Compound indexes for efficient queries
TimetableEntrySchema.index({ student_id: 1, day: 1, time: 1 }, { unique: true }); // Prevent duplicate entries
TimetableEntrySchema.index({ student_id: 1, subject: 1 }); // For subject-wise queries
TimetableEntrySchema.index({ day: 1, time: 1 }); // For daily schedule queries

// Instance methods
TimetableEntrySchema.methods.toJSON = function() {
  const timetableObject = this.toObject();
  delete timetableObject.__v;
  return timetableObject;
};

// Static methods
TimetableEntrySchema.statics.getStudentTimetable = async function(studentId: string) {
  return this.find({ student_id: studentId })
    .sort({ day: 1, time: 1 })
    .exec();
};

TimetableEntrySchema.statics.getStudentTimetableByDay = async function(studentId: string, day: string) {
  return this.find({ student_id: studentId, day: day })
    .sort({ time: 1 })
    .exec();
};

TimetableEntrySchema.statics.deleteStudentTimetable = async function(studentId: string) {
  return this.deleteMany({ student_id: studentId });
};

// Create the model
const TimetableEntry: Model<ITimetableEntry> = mongoose.models.TimetableEntry || 
  mongoose.model<ITimetableEntry>('TimetableEntry', TimetableEntrySchema);

export default TimetableEntry;
