import mongoose, { Schema, Model } from 'mongoose';
import bcrypt from 'bcryptjs';
import { IFaculty } from '@/types';

const FacultySchema: Schema = new Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    minlength: [2, 'Name must be at least 2 characters long'],
    maxlength: [50, 'Name must be less than 50 characters']
  },
  employee_id: {
    type: String,
    required: [true, 'Employee ID is required'],
    unique: true,
    trim: true,
    uppercase: true,
    match: [/^[A-Z0-9]+$/, 'Employee ID must contain only uppercase letters and numbers']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters long']
  },
  class_sessions: [{
    type: String // Session IDs as strings for simplicity
  }]
}, {
  timestamps: true
});

// Note: employee_id index is automatically created by unique: true

// Hash password before saving
FacultySchema.pre('save', async function(next) {
  if (!this.isModified('password')) {
    console.log('🔐 Password not modified, skipping hashing for:', this.employee_id);
    return next();
  }
  
  try {
    console.log('🔐 Hashing password for faculty:', { 
      employeeId: this.employee_id,
      originalPasswordLength: this.password?.length
    });
    
    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(this.password, salt);
    
    console.log('✅ Password hashed successfully for:', this.employee_id);
    
    this.password = hashedPassword;
    next();
  } catch (error: any) {
    console.error('❌ Password hashing error:', error);
    next(error);
  }
});

// Compare password method
FacultySchema.methods.comparePassword = async function(candidatePassword: string): Promise<boolean> {
  try {
    console.log('🔑 Comparing passwords for faculty:', { 
      employeeId: this.employee_id,
      hasStoredPassword: !!this.password,
      candidatePasswordLength: candidatePassword?.length
    });
    
    if (!candidatePassword || !this.password) {
      console.error('❌ Missing password data:', { 
        hasCandidatePassword: !!candidatePassword,
        hasStoredPassword: !!this.password
      });
      return false;
    }
    
    const result = await bcrypt.compare(candidatePassword, this.password);
    console.log('🔐 Password comparison result:', { result });
    return result;
  } catch (error) {
    console.error('❌ Password comparison error:', error);
    return false;
  }
};

// Remove password from JSON output
FacultySchema.methods.toJSON = function() {
  const facultyObject = this.toObject();
  delete facultyObject.password;
  return facultyObject;
};

const Faculty: Model<IFaculty> = mongoose.models.Faculty || mongoose.model<IFaculty>('Faculty', FacultySchema);

export default Faculty;
