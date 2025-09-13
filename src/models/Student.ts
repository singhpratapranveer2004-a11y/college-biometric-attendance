import mongoose, { Schema, Model } from 'mongoose';
import bcrypt from 'bcryptjs';
import { IStudent } from '@/types';

const StudentSchema: Schema = new Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    minlength: [2, 'Name must be at least 2 characters long'],
    maxlength: [50, 'Name must be less than 50 characters']
  },
  enroll_id: {
    type: String,
    required: [true, 'Enrollment ID is required'],
    unique: true,
    trim: true,
    uppercase: true,
    match: [/^[A-Z0-9]+$/, 'Enrollment ID must contain only uppercase letters and numbers']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters long']
  },
  face_token: {
    type: String,
    default: null
  },
  attendance_history: [{
    type: Schema.Types.ObjectId,
    ref: 'AttendanceLog'
  }]
}, {
  timestamps: true
});

// Note: enroll_id index is automatically created by unique: true

// Hash password before saving
StudentSchema.pre('save', async function(next) {
  if (!this.isModified('password')) {
    console.log('🔐 Student password not modified, skipping hashing for:', this.enroll_id);
    return next();
  }
  
  try {
    console.log('🔐 Hashing password for student:', { 
      enrollId: this.enroll_id,
      originalPasswordLength: this.password?.length
    });
    
    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(this.password, salt);
    
    console.log('✅ Password hashed successfully for student:', this.enroll_id);
    
    this.password = hashedPassword;
    next();
  } catch (error: any) {
    console.error('❌ Student password hashing error:', error);
    next(error);
  }
});

// Compare password method
StudentSchema.methods.comparePassword = async function(candidatePassword: string): Promise<boolean> {
  try {
    console.log('🔑 Comparing passwords for student:', { 
      enrollId: this.enroll_id,
      hasStoredPassword: !!this.password,
      candidatePasswordLength: candidatePassword?.length
    });
    
    if (!candidatePassword || !this.password) {
      console.error('❌ Missing password data for student:', { 
        hasCandidatePassword: !!candidatePassword,
        hasStoredPassword: !!this.password
      });
      return false;
    }
    
    const result = await bcrypt.compare(candidatePassword, this.password);
    console.log('🔐 Student password comparison result:', { result, enrollId: this.enroll_id });
    return result;
  } catch (error) {
    console.error('❌ Student password comparison error:', error);
    return false;
  }
};

// Remove password from JSON output
StudentSchema.methods.toJSON = function() {
  const studentObject = this.toObject();
  delete studentObject.password;
  return studentObject;
};

const Student: Model<IStudent> = mongoose.models.Student || mongoose.model<IStudent>('Student', StudentSchema);

export default Student;
