'use client';

import React, { useState } from 'react';
import { TestTube, User, Key, CheckCircle, XCircle, Loader2 } from 'lucide-react';

export default function FacultyAuthTest() {
  const [isLoading, setIsLoading] = useState(false);
  const [testResults, setTestResults] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    employeeId: 'FAC001',
    password: 'password123',
    name: 'Test Faculty'
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const runTest = async (action: string) => {
    setIsLoading(true);
    setError(null);
    setTestResults(null);

    try {
      const response = await fetch('/api/test/faculty-auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action,
          employeeId: formData.employeeId,
          password: formData.password,
          name: formData.name
        }),
      });

      const result = await response.json();
      setTestResults({ action, ...result });

    } catch (error: any) {
      setError(error.message || 'Test failed');
    } finally {
      setIsLoading(false);
    }
  };

  const testNextAuthLogin = async () => {
    setIsLoading(true);
    setError(null);
    setTestResults(null);

    try {
      const { signIn } = await import('next-auth/react');
      
      const result = await signIn('credentials', {
        id: formData.employeeId.toUpperCase(),
        password: formData.password,
        userType: 'faculty',
        redirect: false
      });

      setTestResults({
        action: 'nextauth',
        success: !result?.error,
        error: result?.error,
        ok: result?.ok,
        status: result?.status,
        url: result?.url
      });

    } catch (error: any) {
      setError(error.message || 'NextAuth test failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4">
        <div className="bg-white rounded-lg shadow-md p-8">
          <div className="flex items-center mb-8">
            <TestTube className="w-8 h-8 text-blue-600 mr-3" />
            <h1 className="text-2xl font-bold text-gray-900">Faculty Authentication Test</h1>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {/* Left Column - Test Controls */}
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Test Data</h2>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Employee ID
                    </label>
                    <input
                      type="text"
                      name="employeeId"
                      value={formData.employeeId}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      name="password"
                      value={formData.password}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Name
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {/* Test Buttons */}
                <div className="mt-6 space-y-3">
                  <button
                    onClick={() => runTest('list')}
                    disabled={isLoading}
                    className="w-full flex items-center justify-center px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 disabled:bg-gray-400 transition-colors"
                  >
                    {isLoading ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <User className="w-4 h-4 mr-2" />
                    )}
                    List Faculty
                  </button>

                  <button
                    onClick={() => runTest('register')}
                    disabled={isLoading}
                    className="w-full flex items-center justify-center px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:bg-gray-400 transition-colors"
                  >
                    {isLoading ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <User className="w-4 h-4 mr-2" />
                    )}
                    Test Registration
                  </button>

                  <button
                    onClick={() => runTest('login')}
                    disabled={isLoading}
                    className="w-full flex items-center justify-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 transition-colors"
                  >
                    {isLoading ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Key className="w-4 h-4 mr-2" />
                    )}
                    Test Direct Login
                  </button>

                  <button
                    onClick={testNextAuthLogin}
                    disabled={isLoading}
                    className="w-full flex items-center justify-center px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 disabled:bg-gray-400 transition-colors"
                  >
                    {isLoading ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Key className="w-4 h-4 mr-2" />
                    )}
                    Test NextAuth Login
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column - Results */}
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

              {testResults && (
                <div className="space-y-4">
                  <div className="bg-gray-50 rounded-lg p-4">
                    <h3 className="font-medium text-gray-900 mb-2">
                      {testResults.action} Test Results
                    </h3>
                    <pre className="text-xs text-gray-600 whitespace-pre-wrap overflow-auto max-h-96 bg-white p-3 rounded border">
                      {JSON.stringify(testResults, null, 2)}
                    </pre>
                  </div>

                  {/* Success/Failure Indicators */}
                  {testResults.success !== undefined && (
                    <div className={`flex items-center p-3 rounded-md ${
                      testResults.success 
                        ? 'bg-green-50 border border-green-200' 
                        : 'bg-red-50 border border-red-200'
                    }`}>
                      {testResults.success ? (
                        <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
                      ) : (
                        <XCircle className="w-5 h-5 text-red-600 mr-2" />
                      )}
                      <p className={`text-sm ${
                        testResults.success ? 'text-green-800' : 'text-red-800'
                      }`}>
                        {testResults.success 
                          ? `${testResults.action} test passed!`
                          : `${testResults.action} test failed: ${testResults.error}`
                        }
                      </p>
                    </div>
                  )}

                  {/* Additional Info for Login Tests */}
                  {testResults.data?.passwordValid !== undefined && (
                    <div className={`flex items-center p-3 rounded-md ${
                      testResults.data.passwordValid
                        ? 'bg-green-50 border border-green-200' 
                        : 'bg-red-50 border border-red-200'
                    }`}>
                      {testResults.data.passwordValid ? (
                        <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
                      ) : (
                        <XCircle className="w-5 h-5 text-red-600 mr-2" />
                      )}
                      <p className={`text-sm ${
                        testResults.data.passwordValid ? 'text-green-800' : 'text-red-800'
                      }`}>
                        Password validation: {testResults.data.passwordValid ? 'PASSED' : 'FAILED'}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {!testResults && !error && (
                <div className="text-center py-8 text-gray-500">
                  <TestTube className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                  <p>Run a test to see results here</p>
                </div>
              )}
            </div>
          </div>

          {/* Instructions */}
          <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <h3 className="font-semibold text-blue-900 mb-2">Testing Instructions:</h3>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>1. <strong>List Faculty:</strong> View all registered faculty in the database</li>
              <li>2. <strong>Test Registration:</strong> Register a test faculty account</li>
              <li>3. <strong>Test Direct Login:</strong> Test password validation directly</li>
              <li>4. <strong>Test NextAuth Login:</strong> Test the full NextAuth.js authentication flow</li>
              <li>5. Check console logs for detailed debugging information</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}