'use client';

import { useSession, signOut } from 'next-auth/react';
import { useState, useEffect } from 'react';

export default function AuthDebugPage() {
  const { data: session, status } = useSession();
  const [apiResponse, setApiResponse] = useState<any>(null);
  const [apiError, setApiError] = useState<string>('');

  useEffect(() => {
    if (session?.user?.userType === 'student') {
      testStudentAPI();
    }
  }, [session]);

  const testStudentAPI = async () => {
    try {
      const response = await fetch('/api/student/dashboard');
      const data = await response.json();
      
      if (response.ok) {
        setApiResponse(data);
      } else {
        setApiError(`API Error: ${data.error || 'Unknown error'}`);
      }
    } catch (error) {
      setApiError(`Network Error: ${error}`);
    }
  };

  const testSessionAPI = async () => {
    try {
      const response = await fetch('/api/auth/session');
      const data = await response.json();
      console.log('Session API Response:', data);
    } catch (error) {
      console.error('Session API Error:', error);
    }
  };

  return (
    <div className="min-h-screen p-8 bg-gray-50">
      <div className="max-w-4xl mx-auto space-y-6">
        <h1 className="text-3xl font-bold">Authentication Debug Page</h1>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Session Status */}
          <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-4">Session Status</h2>
            <div className="space-y-2">
              <p><strong>Status:</strong> {status}</p>
              <p><strong>User ID:</strong> {session?.user?.id || 'N/A'}</p>
              <p><strong>User Type:</strong> {session?.user?.userType || 'N/A'}</p>
              <p><strong>User UserId:</strong> {session?.user?.userId || 'N/A'}</p>
              <p><strong>Name:</strong> {session?.user?.name || 'N/A'}</p>
              <p><strong>Email:</strong> {session?.user?.email || 'N/A'}</p>
            </div>
            
            <div className="mt-4 space-x-2">
              <button
                onClick={testSessionAPI}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                Test Session API
              </button>
              <button
                onClick={() => signOut()}
                className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
              >
                Sign Out
              </button>
            </div>
          </div>

          {/* Raw Session Data */}
          <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-4">Raw Session Data</h2>
            <pre className="bg-gray-100 p-4 rounded text-sm overflow-auto max-h-64">
              {JSON.stringify(session, null, 2)}
            </pre>
          </div>

          {/* API Test Results */}
          <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-4">Student API Test</h2>
            {session?.user?.userType === 'student' && (
              <button
                onClick={testStudentAPI}
                className="mb-4 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
              >
                Test Student Dashboard API
              </button>
            )}
            
            {apiError && (
              <div className="text-red-600 mb-4">
                <strong>Error:</strong> {apiError}
              </div>
            )}
            
            {apiResponse && (
              <pre className="bg-gray-100 p-4 rounded text-sm overflow-auto max-h-64">
                {JSON.stringify(apiResponse, null, 2)}
              </pre>
            )}
          </div>

          {/* Navigation Links */}
          <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-4">Navigation Test</h2>
            <div className="space-y-2">
              <a
                href="/student/dashboard"
                className="block px-4 py-2 bg-blue-100 text-blue-800 rounded hover:bg-blue-200"
              >
                Student Dashboard (Hard Link)
              </a>
              <button
                onClick={() => window.location.href = '/student/dashboard'}
                className="block w-full text-left px-4 py-2 bg-green-100 text-green-800 rounded hover:bg-green-200"
              >
                Student Dashboard (Window Location)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}