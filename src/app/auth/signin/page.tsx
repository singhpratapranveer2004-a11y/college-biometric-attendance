'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { signIn, getSession } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, LogIn, GraduationCap, Users, AlertCircle, Loader2, CheckCircle } from 'lucide-react';
import { UserType } from '@/types';
import { validateEnrollmentId, validateEmployeeId } from '@/lib/utils';

function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [userType, setUserType] = useState<UserType>('student');
  const [formData, setFormData] = useState({
    id: '',
    password: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');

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
    setFormData({ id: '', password: '' });
    setError('');
  };

  const validateForm = () => {
    if (!formData.id.trim() || !formData.password.trim()) {
      setError('Please fill in all fields');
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

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters long');
      return false;
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setIsLoading(true);
    setError('');
    setIsSuccess(false);
    setLoadingMessage('Signing in...');

    try {
      console.log('Attempting to sign in with:', { id: formData.id.toUpperCase(), userType });
      
      const result = await signIn('credentials', {
        id: formData.id.toUpperCase(),
        password: formData.password,
        userType,
        redirect: false
      });

      console.log('SignIn result:', result);

      console.log('SignIn result received:', result);
      
      if (result?.error) {
        console.error('SignIn error:', result.error);
        
        // Handle specific error messages with better UX
        let errorMessage = 'An unexpected error occurred. Please try again.';
        
        if (result.error.includes('not found') || result.error.includes('ID not found')) {
          errorMessage = `${userType === 'student' ? 'Student' : 'Faculty'} with this ${userType === 'student' ? 'enrollment' : 'employee'} ID not found. Please check your ID or register first.`;
        } else if (result.error.includes('Invalid password') || result.error.includes('password')) {
          errorMessage = 'Invalid password. Please check your password and try again.';
        } else if (result.error.includes('credentials') || result.error.includes('Invalid')) {
          errorMessage = `Invalid ${userType === 'student' ? 'enrollment' : 'employee'} ID or password.`;
        } else if (result.error.includes('required fields')) {
          errorMessage = 'Please fill in all required fields.';
        } else if (result.error.includes('Authentication system error')) {
          errorMessage = 'Authentication system error. Please contact support.';
        } else if (result.error.includes('network') || result.error.includes('fetch')) {
          errorMessage = 'Server not reachable. Please try again later.';
        } else {
          errorMessage = result.error;
        }
        
        setError(errorMessage);
      } else if (result?.ok) {
        console.log('SignIn successful, checking session...');
        setLoadingMessage('Login successful! Setting up your session...');
        setIsSuccess(true);
        setError(''); // Clear any previous errors
        
        // Wait a bit for session to be established
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        setLoadingMessage('Preparing your dashboard...');
        
        // Check session multiple times to ensure it's established
        let session = await getSession();
        let retries = 0;
        const maxRetries = 5;
        
        while (!session?.user && retries < maxRetries) {
          console.log(`Session not ready, retry ${retries + 1}/${maxRetries}`);
          await new Promise(resolve => setTimeout(resolve, 500));
          session = await getSession();
          retries++;
        }
        
        console.log('Final session after retries:', session);
        
        if (session?.user) {
          // Verify user type matches
          if (session.user.userType === userType) {
            console.log('✅ Login successful, redirecting to dashboard...');
            setLoadingMessage('Redirecting to your dashboard...');
            
            const redirectPath = userType === 'student' ? '/student/dashboard' : '/faculty/dashboard';
            console.log('Redirecting to:', redirectPath);
            
            // Wait briefly to show success message
            await new Promise(resolve => setTimeout(resolve, 800));
            
            // Force a hard redirect to ensure clean state
            window.location.href = redirectPath;
          } else {
            setError(`Session established but user type mismatch. Expected: ${userType}, Got: ${session.user.userType}`);
            setIsSuccess(false);
          }
        } else {
          setError('Session could not be established. Please try signing in again.');
          setIsSuccess(false);
          console.error('Session establishment failed after retries');
        }
      } else {
        setError('Authentication failed. Please check your credentials.');
        console.error('SignIn result was neither success nor error:', result);
      }
    } catch (error: any) {
      console.error('Sign in error:', error);
      
      let errorMessage = 'An unexpected error occurred. Please try again.';
      
      if (error.message?.includes('fetch')) {
        errorMessage = 'Server not reachable. Please try again later.';
      } else if (error.message?.includes('network')) {
        errorMessage = 'Network error. Please check your connection.';
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      setError(errorMessage);
      setIsSuccess(false);
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  };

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
            {userType === 'student' ? 'Student' : 'Faculty'} Sign In
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            Access your biometric attendance portal
          </p>
        </div>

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

        {/* Sign In Form */}
        <div className="bg-white py-8 px-6 shadow-lg rounded-lg">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Error Message */}
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-md p-4">
                <div className="flex items-center">
                  <AlertCircle className="w-5 h-5 text-red-600 mr-2" />
                  <span className="text-sm text-red-800">{error}</span>
                </div>
              </div>
            )}
            
            {/* Success/Loading Message */}
            {(isSuccess || loadingMessage) && (
              <div className={`border rounded-md p-4 ${
                isSuccess 
                  ? 'bg-green-50 border-green-200' 
                  : 'bg-blue-50 border-blue-200'
              }`}>
                <div className="flex items-center">
                  {isLoading && <Loader2 className="w-5 h-5 mr-2 animate-spin text-blue-600" />}
                  {isSuccess && !isLoading && <CheckCircle className="w-5 h-5 mr-2 text-green-600" />}
                  <span className={`text-sm ${
                    isSuccess ? 'text-green-800' : 'text-blue-800'
                  }`}>
                    {loadingMessage || 'Processing...'}
                  </span>
                </div>
              </div>
            )}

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
                  placeholder="Enter your password"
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
                  {loadingMessage || 'Signing In...'}
                </>
              ) : (
                <>
                  <LogIn className="w-5 h-5 mr-2" />
                  Sign In
                </>
              )}
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              Don't have an account?{' '}
              <Link
                href={`/auth/register?userType=${userType}`}
                className={`font-medium hover:underline ${
                  userType === 'student' ? 'text-blue-600' : 'text-indigo-600'
                }`}
              >
                Register as {userType === 'student' ? 'Student' : 'Faculty'}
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

export default function SignInPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    }>
      <SignInForm />
    </Suspense>
  );
}
