'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, UserPlus, GraduationCap, Users, AlertCircle, Loader2, CheckCircle } from 'lucide-react';
import { UserType } from '@/types';
import { validateEnrollmentId, validateEmployeeId } from '@/lib/utils';
import FaceRegistration from '@/components/auth/FaceRegistration';

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [userType, setUserType] = useState<UserType>('student');
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState({
    name: '',
    id: '',
    password: '',
    confirmPassword: '',
    faceToken: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const type = searchParams.get('userType') as UserType;
    if (type && (type === 'student' || type === 'faculty')) {
      setUserType(type);
    }
  }, [searchParams]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    setError('');
  };

  const handleUserTypeChange = (type: UserType) => {
    setUserType(type);
    setFormData({
      name: '',
      id: '',
      password: '',
      confirmPassword: '',
      faceToken: ''
    });
    setCurrentStep(1);
    setError('');
    setSuccess('');
  };

  const validateStep1 = () => {
    if (!formData.name.trim()) {
      setError('Name is required');
      return false;
    }

    if (formData.name.trim().length < 2) {
      setError('Name must be at least 2 characters long');
      return false;
    }

    if (!formData.id.trim()) {
      setError(`${userType === 'student' ? 'Enrollment ID' : 'Employee ID'} is required`);
      return false;
    }

    if (userType === 'student') {
      if (!validateEnrollmentId(formData.id)) {
        setError('Invalid enrollment ID format. Use 6-12 uppercase alphanumeric characters.');
        return false;
      }
    } else {
      if (!validateEmployeeId(formData.id)) {
        setError('Invalid employee ID format. Use 4-10 uppercase alphanumeric characters.');
        return false;
      }
    }

    if (!formData.password.trim()) {
      setError('Password is required');
      return false;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters long');
      return false;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return false;
    }

    return true;
  };

  const handleStep1Submit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateStep1()) return;

    // For faculty, proceed directly to registration
    if (userType === 'faculty') {
      handleFinalSubmit();
    } else {
      // For students, move to face registration step
      setCurrentStep(2);
    }
  };

  const handleFaceRegistrationSuccess = (faceToken: string) => {
    setFormData({ ...formData, faceToken });
    setError('');
  };

  const handleFaceRegistrationError = (error: string) => {
    setError(error);
  };

  const handleFinalSubmit = async () => {
    setIsLoading(true);
    setError('');

    try {
      const endpoint = userType === 'student' 
        ? '/api/auth/register/student' 
        : '/api/auth/register/faculty';

      const payload = userType === 'student' 
        ? {
            name: formData.name.trim(),
            enroll_id: formData.id.toUpperCase(),
            password: formData.password,
            face_token: formData.faceToken || null
          }
        : {
            name: formData.name.trim(),
            employee_id: formData.id.toUpperCase(),
            password: formData.password
          };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      console.log('Registration response status:', response.status);
      console.log('Registration response ok:', response.ok);
      
      const data = await response.json();
      console.log('Registration response data:', data);

      if (response.ok && data.success) {
        setSuccess(`${userType === 'student' ? 'Student' : 'Faculty'} registered successfully!`);
        setTimeout(() => {
          router.push(`/auth/signin?userType=${userType}`);
        }, 2000);
      } else {
        // Handle specific error cases
        let errorMessage = data.error || 'Registration failed. Please try again.';
        
        if (errorMessage.includes('already exists') || errorMessage.includes('ID already exists')) {
          errorMessage = `${userType === 'student' ? 'Enrollment' : 'Employee'} ID already exists. Please use a different ID or sign in instead.`;
        } else if (errorMessage.includes('required')) {
          errorMessage = 'Please fill in all required fields.';
        } else if (errorMessage.includes('password') && errorMessage.includes('6')) {
          errorMessage = 'Password must be at least 6 characters long.';
        } else if (errorMessage.includes('Database connection')) {
          errorMessage = 'Database connection error. Please try again later.';
        } else if (!errorMessage || errorMessage === 'Internal server error') {
          errorMessage = 'Registration failed. Please check your information and try again.';
        }
        
        setError(errorMessage);
      }
    } catch (error: any) {
      console.error('Registration network error:', error);
      
      let errorMessage = 'An unexpected error occurred. Please try again.';
      
      if (error.message?.includes('fetch')) {
        errorMessage = 'Server not reachable. Please try again later.';
      } else if (error.message?.includes('network')) {
        errorMessage = 'Network error. Please check your connection.';
      }
      
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full">
          <div className="bg-white py-8 px-6 shadow-lg rounded-lg text-center">
            <CheckCircle className="w-16 h-16 text-green-600 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Registration Successful!</h2>
            <p className="text-gray-600 mb-6">{success}</p>
            <p className="text-sm text-gray-500">Redirecting to sign in page...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        {/* Header */}
        <div className="text-center">
          <div className="flex justify-center mb-4">
            {userType === 'student' ? (
              <GraduationCap className="w-16 h-16 text-blue-600" />
            ) : (
              <Users className="w-16 h-16 text-indigo-600" />
            )}
          </div>
          <h2 className="text-3xl font-bold text-gray-900">
            {userType === 'student' ? 'Student' : 'Faculty'} Registration
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            Create your biometric attendance account
          </p>
        </div>

        {/* Step Indicator for Students */}
        {userType === 'student' && (
          <div className="flex justify-center mb-8">
            <div className="flex items-center space-x-4">
              <div className={`flex items-center justify-center w-8 h-8 rounded-full ${
                currentStep >= 1 ? 'bg-blue-600 text-white' : 'bg-gray-300 text-gray-600'
              }`}>
                1
              </div>
              <div className={`w-12 h-0.5 ${currentStep >= 2 ? 'bg-blue-600' : 'bg-gray-300'}`}></div>
              <div className={`flex items-center justify-center w-8 h-8 rounded-full ${
                currentStep >= 2 ? 'bg-blue-600 text-white' : 'bg-gray-300 text-gray-600'
              }`}>
                2
              </div>
            </div>
          </div>
        )}

        {/* User Type Selector */}
        <div className="bg-white p-1 rounded-lg shadow-sm">
          <div className="grid grid-cols-2 gap-1">
            <button
              onClick={() => handleUserTypeChange('student')}
              className={`flex items-center justify-center py-3 px-4 text-sm font-medium rounded-md transition-colors ${
                userType === 'student'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <GraduationCap className="w-4 h-4 mr-2" />
              Student
            </button>
            <button
              onClick={() => handleUserTypeChange('faculty')}
              className={`flex items-center justify-center py-3 px-4 text-sm font-medium rounded-md transition-colors ${
                userType === 'faculty'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Users className="w-4 h-4 mr-2" />
              Faculty
            </button>
          </div>
        </div>

        {/* Registration Form */}
        <div className="bg-white py-8 px-6 shadow-lg rounded-lg">
          {currentStep === 1 && (
            <form onSubmit={handleStep1Submit} className="space-y-6">
              {error && (
                <div className="bg-red-50 border border-red-200 rounded-md p-4">
                  <div className="flex items-center">
                    <AlertCircle className="w-5 h-5 text-red-600 mr-2" />
                    <span className="text-sm text-red-800">{error}</span>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="name" className="block text-sm font-medium text-gray-700">
                  Full Name
                </label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  required
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="Enter your full name"
                  className="mt-1 block w-full px-3 py-3 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label htmlFor="id" className="block text-sm font-medium text-gray-700">
                  {userType === 'student' ? 'Enrollment ID' : 'Employee ID'}
                </label>
                <input
                  id="id"
                  name="id"
                  type="text"
                  required
                  value={formData.id}
                  onChange={handleInputChange}
                  placeholder={userType === 'student' ? 'Enter enrollment ID' : 'Enter employee ID'}
                  className="mt-1 block w-full px-3 py-3 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                  Password
                </label>
                <div className="mt-1 relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={formData.password}
                    onChange={handleInputChange}
                    placeholder="Enter your password (min 6 characters)"
                    className="block w-full px-3 py-3 pr-10 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                  >
                    {showPassword ? (
                      <EyeOff className="w-5 h-5 text-gray-400" />
                    ) : (
                      <Eye className="w-5 h-5 text-gray-400" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700">
                  Confirm Password
                </label>
                <div className="mt-1 relative">
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    value={formData.confirmPassword}
                    onChange={handleInputChange}
                    placeholder="Confirm your password"
                    className="block w-full px-3 py-3 pr-10 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-5 h-5 text-gray-400" />
                    ) : (
                      <Eye className="w-5 h-5 text-gray-400" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className={`w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white transition-colors ${
                  userType === 'student'
                    ? 'bg-blue-600 hover:bg-blue-700 focus:ring-blue-500'
                    : 'bg-indigo-600 hover:bg-indigo-700 focus:ring-indigo-500'
                } focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin mr-2" />
                    {userType === 'student' ? 'Next Step...' : 'Registering...'}
                  </>
                ) : (
                  <>
                    <UserPlus className="w-5 h-5 mr-2" />
                    {userType === 'student' ? 'Next: Face Registration' : 'Register Faculty'}
                  </>
                )}
              </button>
            </form>
          )}

          {currentStep === 2 && userType === 'student' && (
            <div className="space-y-6">
              <div className="text-center">
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Step 2: Face Registration
                </h3>
                <p className="text-sm text-gray-600">
                  Register your face for biometric attendance marking
                </p>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-md p-4">
                  <div className="flex items-center">
                    <AlertCircle className="w-5 h-5 text-red-600 mr-2" />
                    <span className="text-sm text-red-800">{error}</span>
                  </div>
                </div>
              )}

              <FaceRegistration
                onSuccess={handleFaceRegistrationSuccess}
                onError={handleFaceRegistrationError}
                isRequired={false}
              />

              <div className="flex space-x-4">
                <button
                  onClick={() => setCurrentStep(1)}
                  className="flex-1 py-3 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                  Back
                </button>
                <button
                  onClick={handleFinalSubmit}
                  disabled={isLoading}
                  className="flex-1 flex justify-center items-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin mr-2" />
                      Registering...
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-5 h-5 mr-2" />
                      Complete Registration
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              Already have an account?{' '}
              <Link
                href={`/auth/signin?userType=${userType}`}
                className={`font-medium hover:underline ${
                  userType === 'student' ? 'text-blue-600' : 'text-indigo-600'
                }`}
              >
                Sign in as {userType === 'student' ? 'Student' : 'Faculty'}
              </Link>
            </p>
            <p className="mt-2 text-sm text-gray-500">
              <Link href="/" className="hover:underline">
                ← Back to Home
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    }>
      <RegisterForm />
    </Suspense>
  );
}
