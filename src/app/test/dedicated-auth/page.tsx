'use client';

import React, { useState } from 'react';
import AlternativeAuth from '@/components/auth/AlternativeAuth';
import { UserType } from '@/types';

export default function DedicatedAuthTestPage() {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [userType, setUserType] = useState<UserType>('student');

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Dedicated API Endpoints Test
          </h1>
          <p className="text-lg text-gray-600">
            Test the new dedicated authentication endpoints
          </p>
          <div className="mt-4 p-4 bg-white rounded-lg shadow-sm">
            <h2 className="text-lg font-semibold mb-2">Available Endpoints:</h2>
            <div className="text-sm text-left space-y-1">
              <div><code className="bg-gray-100 px-2 py-1 rounded">POST /api/faculty/register</code></div>
              <div><code className="bg-gray-100 px-2 py-1 rounded">POST /api/faculty/login</code></div>
              <div><code className="bg-gray-100 px-2 py-1 rounded">POST /api/student/register</code></div>
              <div><code className="bg-gray-100 px-2 py-1 rounded">POST /api/student/login</code></div>
            </div>
          </div>
        </div>

        {/* Mode and User Type Selectors */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Mode Selector */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Authentication Mode
              </label>
              <div className="space-y-2">
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="mode"
                    value="register"
                    checked={mode === 'register'}
                    onChange={(e) => setMode(e.target.value as 'login' | 'register')}
                    className="mr-2"
                  />
                  <span>Registration</span>
                </label>
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="mode"
                    value="login"
                    checked={mode === 'login'}
                    onChange={(e) => setMode(e.target.value as 'login' | 'register')}
                    className="mr-2"
                  />
                  <span>Login</span>
                </label>
              </div>
            </div>

            {/* User Type Selector */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                User Type
              </label>
              <div className="space-y-2">
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="userType"
                    value="student"
                    checked={userType === 'student'}
                    onChange={(e) => setUserType(e.target.value as UserType)}
                    className="mr-2"
                  />
                  <span>Student</span>
                </label>
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="userType"
                    value="faculty"
                    checked={userType === 'faculty'}
                    onChange={(e) => setUserType(e.target.value as UserType)}
                    className="mr-2"
                  />
                  <span>Faculty</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Current Configuration Display */}
        <div className="bg-gray-100 rounded-lg p-4 mb-6 text-center">
          <p className="text-sm text-gray-600">
            Testing: <span className="font-semibold">{mode === 'login' ? 'Login' : 'Registration'}</span> for{' '}
            <span className="font-semibold">{userType === 'student' ? 'Student' : 'Faculty'}</span>
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Endpoint: <code>POST /api/{userType}/{mode === 'login' ? 'login' : 'register'}</code>
          </p>
        </div>

        {/* Authentication Component */}
        <AlternativeAuth mode={mode} userType={userType} />

        {/* API Documentation */}
        <div className="mt-8 bg-white rounded-lg shadow-sm p-6">
          <h3 className="text-lg font-semibold mb-4">API Payload Examples</h3>
          
          <div className="space-y-4">
            {/* Registration Payload */}
            <div>
              <h4 className="font-medium text-gray-700">Registration ({userType}):</h4>
              <pre className="bg-gray-100 p-3 rounded text-sm overflow-x-auto">
{userType === 'student' ? 
`{
  "fullName": "John Doe",
  "enroll_id": "ST001",
  "password": "securepass123",
  "face_token": "optional_face_token"
}` :
`{
  "fullName": "Jane Smith",
  "employee_id": "EMP001", 
  "password": "securepass123"
}`}
              </pre>
            </div>

            {/* Login Payload */}
            <div>
              <h4 className="font-medium text-gray-700">Login ({userType}):</h4>
              <pre className="bg-gray-100 p-3 rounded text-sm overflow-x-auto">
{userType === 'student' ?
`{
  "enroll_id": "ST001",
  "password": "securepass123"
}` :
`{
  "employee_id": "EMP001",
  "password": "securepass123"
}`}
              </pre>
            </div>
          </div>
        </div>

        {/* Error Handling Examples */}
        <div className="mt-6 bg-white rounded-lg shadow-sm p-6">
          <h3 className="text-lg font-semibold mb-4">Error Handling</h3>
          <div className="space-y-2 text-sm">
            <div>✅ <strong>Duplicate ID:</strong> "Faculty/Student ID already exists."</div>
            <div>✅ <strong>Wrong password:</strong> "Invalid password."</div>
            <div>✅ <strong>User not found:</strong> "Faculty/Student ID not found."</div>
            <div>✅ <strong>Database down:</strong> "Database connection failed."</div>
            <div>✅ <strong>Password hashing:</strong> Implemented with bcrypt</div>
            <div>✅ <strong>Redirects:</strong> Registration → Login page, Login → Dashboard</div>
          </div>
        </div>
      </div>
    </div>
  );
}