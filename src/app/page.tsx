'use client';

import React from 'react';
import Link from 'next/link';
import { GraduationCap, Users, Scan, Shield, Clock, BarChart3 } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div className="flex items-center space-x-2">
              <Scan className="w-8 h-8 text-blue-600" />
              <h1 className="text-2xl font-bold text-gray-900">BiometricAttend</h1>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Hero Section */}
        <div className="text-center mb-16">
          <h2 className="text-4xl font-bold text-gray-900 mb-4">
            College Biometric Attendance System
          </h2>
          <p className="text-xl text-gray-600 mb-8 max-w-3xl mx-auto">
            Secure, accurate, and efficient attendance management using facial recognition technology. 
            Perfect for educational institutions seeking modern attendance solutions.
          </p>
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
          <div className="bg-white p-6 rounded-lg shadow-md text-center">
            <Scan className="w-12 h-12 text-blue-600 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Biometric Recognition</h3>
            <p className="text-gray-600">Advanced facial recognition for secure and contactless attendance marking</p>
          </div>
          
          <div className="bg-white p-6 rounded-lg shadow-md text-center">
            <Clock className="w-12 h-12 text-green-600 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Real-time Tracking</h3>
            <p className="text-gray-600">Instant attendance logging with real-time session management</p>
          </div>
          
          <div className="bg-white p-6 rounded-lg shadow-md text-center">
            <BarChart3 className="w-12 h-12 text-purple-600 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Analytics & Reports</h3>
            <p className="text-gray-600">Comprehensive attendance analytics and exportable reports</p>
          </div>
        </div>

        {/* User Selection */}
        <div className="bg-white rounded-xl shadow-lg p-8">
          <h3 className="text-2xl font-bold text-gray-900 text-center mb-8">
            Choose Your Role
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {/* Student Section */}
            <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-8 rounded-lg border-2 border-transparent hover:border-blue-300 transition-all">
              <div className="text-center">
                <GraduationCap className="w-16 h-16 text-blue-600 mx-auto mb-4" />
                <h4 className="text-xl font-bold text-gray-900 mb-4">Student Portal</h4>
                <p className="text-gray-600 mb-6">
                  Register your biometric data, view your attendance history, and track your academic progress.
                </p>
                
                <div className="space-y-3 mb-6">
                  <div className="flex items-center space-x-3">
                    <Shield className="w-5 h-5 text-green-600" />
                    <span className="text-sm text-gray-700">Secure face registration</span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <Clock className="w-5 h-5 text-green-600" />
                    <span className="text-sm text-gray-700">Real-time attendance tracking</span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <BarChart3 className="w-5 h-5 text-green-600" />
                    <span className="text-sm text-gray-700">Personal attendance analytics</span>
                  </div>
                </div>

                <div className="space-y-3">
                  <Link 
                    href="/auth/signin?userType=student"
                    className="block w-full bg-blue-600 text-white font-medium py-3 px-6 rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Student Login
                  </Link>
                  <Link 
                    href="/auth/register?userType=student"
                    className="block w-full bg-white text-blue-600 font-medium py-3 px-6 rounded-lg border border-blue-600 hover:bg-blue-50 transition-colors"
                  >
                    Register as Student
                  </Link>
                </div>
              </div>
            </div>

            {/* Faculty Section */}
            <div className="bg-gradient-to-br from-indigo-50 to-indigo-100 p-8 rounded-lg border-2 border-transparent hover:border-indigo-300 transition-all">
              <div className="text-center">
                <Users className="w-16 h-16 text-indigo-600 mx-auto mb-4" />
                <h4 className="text-xl font-bold text-gray-900 mb-4">Faculty Portal</h4>
                <p className="text-gray-600 mb-6">
                  Manage attendance sessions, track student participation, and generate comprehensive reports.
                </p>
                
                <div className="space-y-3 mb-6">
                  <div className="flex items-center space-x-3">
                    <Scan className="w-5 h-5 text-green-600" />
                    <span className="text-sm text-gray-700">Manage attendance sessions</span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <BarChart3 className="w-5 h-5 text-green-600" />
                    <span className="text-sm text-gray-700">Advanced reporting tools</span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <Users className="w-5 h-5 text-green-600" />
                    <span className="text-sm text-gray-700">Student management</span>
                  </div>
                </div>

                <div className="space-y-3">
                  <Link 
                    href="/auth/signin?userType=faculty"
                    className="block w-full bg-indigo-600 text-white font-medium py-3 px-6 rounded-lg hover:bg-indigo-700 transition-colors"
                  >
                    Faculty Login
                  </Link>
                  <Link 
                    href="/auth/register?userType=faculty"
                    className="block w-full bg-white text-indigo-600 font-medium py-3 px-6 rounded-lg border border-indigo-600 hover:bg-indigo-50 transition-colors"
                  >
                    Register as Faculty
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center text-gray-600">
            <p>&copy; 2024 BiometricAttend. Secure attendance management system.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
