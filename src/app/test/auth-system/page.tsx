'use client';

import React, { useState } from 'react';
import { TestTube, User, Key, CheckCircle, XCircle, Loader2, UserPlus, LogIn } from 'lucide-react';

interface TestResult {
  action: string;
  success: boolean;
  error?: string;
  data?: any;
  response?: any;
}

export default function AuthSystemTest() {
  const [isLoading, setIsLoading] = useState(false);
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [studentData, setStudentData] = useState({
    name: 'Test Student',
    enroll_id: 'STU001',
    password: 'password123'
  });
  const [facultyData, setFacultyData] = useState({
    name: 'Test Faculty',
    employee_id: 'FAC001',
    password: 'password123'
  });

  const addTestResult = (result: TestResult) => {
    setTestResults(prev => [result, ...prev]);
  };

  const clearResults = () => {
    setTestResults([]);
    setError(null);
  };

  const testStudentRegistration = async () => {
    setIsLoading(true);
    setError(null);

    try {
      console.log('🧪 Testing student registration...');
      
      const response = await fetch('/api/auth/register/student', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(studentData),
      });

      const data = await response.json();
      
      addTestResult({
        action: 'Student Registration',
        success: response.ok && data.success,
        error: data.error,
        data: data.data,
        response: {
          status: response.status,
          statusText: response.statusText,
          ok: response.ok
        }
      });

    } catch (error: any) {
      addTestResult({
        action: 'Student Registration',
        success: false,
        error: error.message,
        data: null
      });
    } finally {
      setIsLoading(false);
    }
  };

  const testFacultyRegistration = async () => {
    setIsLoading(true);
    setError(null);

    try {
      console.log('🧪 Testing faculty registration...');
      
      const response = await fetch('/api/auth/register/faculty', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(facultyData),
      });

      const data = await response.json();
      
      addTestResult({
        action: 'Faculty Registration',
        success: response.ok && data.success,
        error: data.error,
        data: data.data,
        response: {
          status: response.status,
          statusText: response.statusText,
          ok: response.ok
        }
      });

    } catch (error: any) {
      addTestResult({
        action: 'Faculty Registration',
        success: false,
        error: error.message,
        data: null
      });
    } finally {
      setIsLoading(false);
    }
  };

  const testStudentLogin = async () => {
    setIsLoading(true);
    setError(null);

    try {
      console.log('🧪 Testing student login...');
      
      const { signIn } = await import('next-auth/react');
      
      const result = await signIn('credentials', {
        id: studentData.enroll_id.toUpperCase(),
        password: studentData.password,
        userType: 'student',
        redirect: false
      });

      addTestResult({
        action: 'Student Login',
        success: !result?.error,
        error: result?.error,
        data: {
          ok: result?.ok,
          status: result?.status,
          url: result?.url
        }
      });

    } catch (error: any) {
      addTestResult({
        action: 'Student Login',
        success: false,
        error: error.message,
        data: null
      });
    } finally {
      setIsLoading(false);
    }
  };

  const testFacultyLogin = async () => {
    setIsLoading(true);
    setError(null);

    try {
      console.log('🧪 Testing faculty login...');
      
      const { signIn } = await import('next-auth/react');
      
      const result = await signIn('credentials', {
        id: facultyData.employee_id.toUpperCase(),
        password: facultyData.password,
        userType: 'faculty',
        redirect: false
      });

      addTestResult({
        action: 'Faculty Login',
        success: !result?.error,
        error: result?.error,
        data: {
          ok: result?.ok,
          status: result?.status,
          url: result?.url
        }
      });

    } catch (error: any) {
      addTestResult({
        action: 'Faculty Login',
        success: false,
        error: error.message,
        data: null
      });
    } finally {
      setIsLoading(false);
    }
  };

  const runFullTest = async () => {
    clearResults();
    setIsLoading(true);
    
    console.log('🚀 Running complete authentication system test...');
    
    // Test registration first
    await testStudentRegistration();
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    await testFacultyRegistration();
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Test login
    await testStudentLogin();
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    await testFacultyLogin();
    
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-6xl mx-auto px-4">
        <div className="bg-white rounded-lg shadow-md p-8">
          <div className="flex items-center mb-8">
            <TestTube className="w-8 h-8 text-blue-600 mr-3" />
            <h1 className="text-2xl font-bold text-gray-900">Authentication System Test</h1>
          </div>

          <div className="grid lg:grid-cols-3 gap-8">
            {/* Left Column - Student Test Data */}
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Student Test Data</h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                    <input
                      type="text"
                      value={studentData.name}
                      onChange={(e) => setStudentData({...studentData, name: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Enrollment ID</label>
                    <input
                      type="text"
                      value={studentData.enroll_id}
                      onChange={(e) => setStudentData({...studentData, enroll_id: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                    <input
                      type="password"
                      value={studentData.password}
                      onChange={(e) => setStudentData({...studentData, password: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    />
                  </div>
                </div>

                <div className="mt-6 space-y-3">
                  <button
                    onClick={testStudentRegistration}
                    disabled={isLoading}
                    className="w-full flex items-center justify-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400"
                  >
                    <UserPlus className="w-4 h-4 mr-2" />
                    Test Student Registration
                  </button>
                  <button
                    onClick={testStudentLogin}
                    disabled={isLoading}
                    className="w-full flex items-center justify-center px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:bg-gray-400"
                  >
                    <LogIn className="w-4 h-4 mr-2" />
                    Test Student Login
                  </button>
                </div>
              </div>
            </div>

            {/* Middle Column - Faculty Test Data */}
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Faculty Test Data</h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                    <input
                      type="text"
                      value={facultyData.name}
                      onChange={(e) => setFacultyData({...facultyData, name: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Employee ID</label>
                    <input
                      type="text"
                      value={facultyData.employee_id}
                      onChange={(e) => setFacultyData({...facultyData, employee_id: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                    <input
                      type="password"
                      value={facultyData.password}
                      onChange={(e) => setFacultyData({...facultyData, password: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    />
                  </div>
                </div>

                <div className="mt-6 space-y-3">
                  <button
                    onClick={testFacultyRegistration}
                    disabled={isLoading}
                    className="w-full flex items-center justify-center px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:bg-gray-400"
                  >
                    <UserPlus className="w-4 h-4 mr-2" />
                    Test Faculty Registration
                  </button>
                  <button
                    onClick={testFacultyLogin}
                    disabled={isLoading}
                    className="w-full flex items-center justify-center px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 disabled:bg-gray-400"
                  >
                    <LogIn className="w-4 h-4 mr-2" />
                    Test Faculty Login
                  </button>
                </div>

                <div className="mt-6 pt-6 border-t border-gray-200 space-y-3">
                  <button
                    onClick={runFullTest}
                    disabled={isLoading}
                    className="w-full flex items-center justify-center px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:bg-gray-400"
                  >
                    {isLoading ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <TestTube className="w-4 h-4 mr-2" />
                    )}
                    Run Full Test Suite
                  </button>
                  <button
                    onClick={clearResults}
                    className="w-full flex items-center justify-center px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700"
                  >
                    Clear Results
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column - Test Results */}
            <div>
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Test Results</h2>
              
              {error && (
                <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-md">
                  <div className="flex items-center">
                    <XCircle className="w-5 h-5 text-red-600 mr-2" />
                    <p className="text-sm text-red-800">{error}</p>
                  </div>
                </div>
              )}

              <div className="space-y-4 max-h-96 overflow-y-auto">
                {testResults.map((result, index) => (
                  <div key={index} className={`p-4 rounded-lg border ${
                    result.success 
                      ? 'bg-green-50 border-green-200' 
                      : 'bg-red-50 border-red-200'
                  }`}>
                    <div className="flex items-center mb-2">
                      {result.success ? (
                        <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
                      ) : (
                        <XCircle className="w-5 h-5 text-red-600 mr-2" />
                      )}
                      <h3 className={`font-medium ${
                        result.success ? 'text-green-800' : 'text-red-800'
                      }`}>
                        {result.action}
                      </h3>
                    </div>
                    
                    {result.error && (
                      <p className="text-sm text-red-700 mb-2">
                        <strong>Error:</strong> {result.error}
                      </p>
                    )}
                    
                    {result.response && (
                      <div className="text-xs text-gray-600 mb-2">
                        <strong>Response:</strong> {result.response.status} {result.response.statusText}
                      </div>
                    )}
                    
                    {result.data && (
                      <details className="text-xs text-gray-600">
                        <summary className="cursor-pointer font-medium">Data</summary>
                        <pre className="mt-2 p-2 bg-white rounded border overflow-auto">
                          {JSON.stringify(result.data, null, 2)}
                        </pre>
                      </details>
                    )}
                  </div>
                ))}

                {testResults.length === 0 && (
                  <div className="text-center py-8 text-gray-500">
                    <TestTube className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                    <p>Run tests to see results here</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Instructions */}
          <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <h3 className="font-semibold text-blue-900 mb-2">Testing Instructions:</h3>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>1. <strong>Individual Tests:</strong> Test registration and login separately</li>
              <li>2. <strong>Full Test Suite:</strong> Run complete registration and login flow</li>
              <li>3. <strong>Modify Test Data:</strong> Change IDs and passwords to test different scenarios</li>
              <li>4. <strong>Check Console:</strong> View detailed logs in browser console</li>
              <li>5. <strong>Error Handling:</strong> Test with invalid data to verify error messages</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}