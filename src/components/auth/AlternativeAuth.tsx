'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, LogIn, UserPlus, GraduationCap, Users, AlertCircle, Loader2, CheckCircle } from 'lucide-react';
import { UserType } from '@/types';

interface AuthComponentProps {
  mode: 'login' | 'register';
  userType: UserType;
}

export default function AlternativeAuth({ mode, userType }: AuthComponentProps) {
  const router = useRouter();
  const [formData, setFormData] = useState({
    fullName: '',
    ID: '',
    password: '',
    confirmPassword: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    setError('');
  };

  const validateForm = () => {
    if (mode === 'register') {
      if (!formData.fullName.trim()) {
        setError('Full name is required');
        return false;
      }
      if (formData.fullName.trim().length < 2) {
        setError('Full name must be at least 2 characters long');
        return false;
      }
    }

    if (!formData.ID.trim()) {
      setError(`${userType === 'student' ? 'Enrollment' : 'Employee'} ID is required`);
      return false;
    }

    if (!formData.password.trim()) {
      setError('Password is required');
      return false;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters long');
      return false;
    }

    if (mode === 'register' && formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return false;
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setIsLoading(true);
    setError('');
    setSuccess('');

    try {
      const endpoint = mode === 'login' 
        ? `/api/${userType}/login`
        : `/api/${userType}/register`;

      const payload = mode === 'login'
        ? {
            [userType === 'student' ? 'enroll_id' : 'employee_id']: formData.ID.toUpperCase(),
            password: formData.password
          }
        : {
            fullName: formData.fullName.trim(),
            [userType === 'student' ? 'enroll_id' : 'employee_id']: formData.ID.toUpperCase(),
            password: formData.password
          };

      console.log(`${mode} request to:`, endpoint);
      console.log(`${mode} payload:`, payload);

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      console.log(`${mode} response:`, { status: response.status, data });

      if (response.ok && data.success) {
        if (mode === 'register') {
          setSuccess(`${userType === 'student' ? 'Student' : 'Faculty'} registered successfully!`);
          setTimeout(() => {
            // Switch to login mode or redirect
            router.push(`/auth/signin?userType=${userType}`);
          }, 2000);
        } else {
          setSuccess(`${userType === 'student' ? 'Student' : 'Faculty'} login successful!`);
          // Store user data in session/localStorage if needed
          sessionStorage.setItem('user', JSON.stringify(data.data));
          
          setTimeout(() => {
            // Redirect to appropriate dashboard
            const dashboardPath = userType === 'student' ? '/student/dashboard' : '/faculty/dashboard';
            router.push(dashboardPath);
          }, 1000);
        }
      } else {
        // Handle specific error cases
        let errorMessage = data.error || `${mode === 'login' ? 'Login' : 'Registration'} failed. Please try again.`;
        
        if (errorMessage.includes('already exists') || errorMessage.includes('ID already exists')) {
          errorMessage = `${userType === 'student' ? 'Student' : 'Faculty'} ID already exists. Please use a different ID or sign in instead.`;
        } else if (errorMessage.includes('not found') || errorMessage.includes('ID not found')) {
          errorMessage = `${userType === 'student' ? 'Student' : 'Faculty'} ID not found. Please check your ID or register first.`;
        } else if (errorMessage.includes('Invalid password')) {
          errorMessage = 'Invalid password. Please check your password and try again.';
        } else if (errorMessage.includes('Database connection failed')) {
          errorMessage = 'Database connection failed. Please try again later.';
        }
        
        setError(errorMessage);
      }
    } catch (error: any) {
      console.error(`${mode} network error:`, error);
      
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

  if (success && mode === 'register') {
    return (
      <div className="bg-white py-8 px-6 shadow-lg rounded-lg text-center">
        <CheckCircle className="w-16 h-16 text-green-600 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          {mode === 'register' ? 'Registration' : 'Login'} Successful!
        </h2>
        <p className="text-gray-600 mb-6">{success}</p>
        <p className="text-sm text-gray-500">
          {mode === 'register' ? 'Redirecting to sign in page...' : 'Redirecting to dashboard...'}
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white py-8 px-6 shadow-lg rounded-lg">
      <div className="text-center mb-6">
        <div className="flex justify-center mb-4">
          {userType === 'student' ? (
            <GraduationCap className="w-12 h-12 text-blue-600" />
          ) : (
            <Users className="w-12 h-12 text-indigo-600" />
          )}
        </div>
        <h2 className="text-2xl font-bold text-gray-900">
          {userType === 'student' ? 'Student' : 'Faculty'} {mode === 'login' ? 'Login' : 'Registration'}
        </h2>
        <p className="text-sm text-gray-600 mt-1">
          Using dedicated API endpoints
        </p>
      </div>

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

        {/* Success Message */}
        {success && mode === 'login' && (
          <div className="bg-green-50 border border-green-200 rounded-md p-4">
            <div className="flex items-center">
              <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
              <span className="text-sm text-green-800">{success}</span>
            </div>
          </div>
        )}

        {/* Full Name (Registration only) */}
        {mode === 'register' && (
          <div>
            <label htmlFor="fullName" className="block text-sm font-medium text-gray-700">
              Full Name
            </label>
            <input
              id="fullName"
              name="fullName"
              type="text"
              required
              value={formData.fullName}
              onChange={handleInputChange}
              placeholder="Enter your full name"
              className="mt-1 block w-full px-3 py-3 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
        )}

        {/* ID Field */}
        <div>
          <label htmlFor="ID" className="block text-sm font-medium text-gray-700">
            {userType === 'student' ? 'Enrollment ID' : 'Employee ID'}
          </label>
          <input
            id="ID"
            name="ID"
            type="text"
            required
            value={formData.ID}
            onChange={handleInputChange}
            placeholder={`Enter your ${userType === 'student' ? 'enrollment' : 'employee'} ID`}
            className="mt-1 block w-full px-3 py-3 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        {/* Password */}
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

        {/* Confirm Password (Registration only) */}
        {mode === 'register' && (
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
        )}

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
              {mode === 'login' ? 'Signing In...' : 'Registering...'}
            </>
          ) : (
            <>
              {mode === 'login' ? (
                <LogIn className="w-5 h-5 mr-2" />
              ) : (
                <UserPlus className="w-5 h-5 mr-2" />
              )}
              {mode === 'login' ? 'Sign In' : 'Register'}
            </>
          )}
        </button>
      </form>
    </div>
  );
}