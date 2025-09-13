'use client';

import React, { useState, useEffect, ErrorInfo } from 'react';
import { useSession } from 'next-auth/react';
import Sidebar from '@/components/layout/Sidebar';
import dynamic from 'next/dynamic';
const AttendanceChart = dynamic(() => import('@/components/charts/AttendanceChart'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-64 bg-gray-50 rounded-lg animate-pulse">
      <div className="text-gray-500">Loading chart...</div>
    </div>
  ),
});
import RequiredAttendanceCalculator from '@/components/student/RequiredAttendanceCalculator';
import TimetableUpload from '@/components/student/TimetableUpload';
import TimetableDisplay from '@/components/student/TimetableDisplay';
import AttendanceMarking from '@/components/student/AttendanceMarking';
import { 
  User, 
  Calendar, 
  BarChart3, 
  Clock, 
  CheckCircle, 
  XCircle,
  TrendingUp,
  BookOpen,
  Upload,
  Calculator
} from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends React.Component<{children: React.ReactNode}, ErrorBoundaryState> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="text-center p-8">
            <h1 className="text-2xl font-bold text-red-600 mb-4">Something went wrong</h1>
            <p className="text-gray-600 mb-4">An error occurred while loading the dashboard.</p>
            <p className="text-sm text-gray-500">{this.state.error?.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

interface AttendanceData {
  totalClasses: number;
  attendedClasses: number;
  percentage: number;
  subjectWise: Array<{
    subject: string;
    attended: number;
    total: number;
    percentage: number;
  }>;
  recentAttendance: Array<{
    date: string;
    subject: string;
    status: 'present' | 'absent';
  }>;
}

interface StudentData {
  name: string;
  enrollmentId: string;
  department: string;
  semester: string;
  attendance: AttendanceData;
}

export default function StudentDashboard() {
  const { data: session, status } = useSession();
  const [studentData, setStudentData] = useState<StudentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [timetableRefreshTrigger, setTimetableRefreshTrigger] = useState(0);

  useEffect(() => {
    console.log('Student Dashboard useEffect triggered - Status:', status);
    
    if (status === 'loading') {
      console.log('Session still loading, waiting...');
      return;
    }
    
    console.log('Student Dashboard - Session data:', {
      user: session?.user,
      userType: session?.user?.userType,
      userId: session?.user?.userId,
      status
    });
    
    if (status === 'unauthenticated' || !session?.user) {
      console.log('No session found, redirecting to signin');
      window.location.href = '/auth/signin?userType=student';
      return;
    }
    
    if (session.user.userType !== 'student') {
      console.log('User is not a student, redirecting. User type:', session.user.userType);
      window.location.href = '/auth/signin?userType=student';
      return;
    }
    
    console.log('Valid student session found, fetching data...');
    fetchStudentData();
  }, [session, status]);

  const fetchStudentData = async () => {
    try {
      const response = await fetch('/api/student/dashboard');
      if (response.ok) {
        const data = await response.json();
        setStudentData(data.student);
      }
    } catch (error) {
      console.error('Error fetching student data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Function to handle timetable upload success
  const handleTimetableUploadSuccess = () => {
    setTimetableRefreshTrigger(prev => prev + 1);
    fetchStudentData(); // Also refresh student data
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  const sidebarItems = [
    { key: 'dashboard', label: 'Dashboard', icon: BarChart3 },
    { key: 'attendance', label: 'Mark Attendance', icon: CheckCircle },
    { key: 'timetable', label: 'My Timetable', icon: Calendar },
    { key: 'upload-timetable', label: 'Upload Timetable', icon: Upload },
    { key: 'calculator', label: 'Attendance Calculator', icon: Calculator }
  ];

  const getAttendanceStatus = (percentage: number) => {
    if (percentage >= 85) return { color: 'text-green-600', bg: 'bg-green-100', status: 'Excellent' };
    if (percentage >= 75) return { color: 'text-blue-600', bg: 'bg-blue-100', status: 'Good' };
    if (percentage >= 65) return { color: 'text-yellow-600', bg: 'bg-yellow-100', status: 'Average' };
    return { color: 'text-red-600', bg: 'bg-red-100', status: 'Critical' };
  };

  const attendanceStatus = studentData ? getAttendanceStatus(studentData.attendance.percentage) : null;

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gray-50 flex">
      <Sidebar 
        items={sidebarItems}
        activeItem={activeTab}
        onItemClick={setActiveTab}
        userType="student"
      />
      
      <div className="flex-1 ml-64">
        <div className="p-8">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900">Student Dashboard</h1>
            <p className="text-gray-600">Welcome back, {studentData?.name || session?.user?.name}</p>
          </div>

          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Personal Information Card */}
              <div className="bg-white rounded-lg shadow-sm border p-6">
                <div className="flex items-center mb-4">
                  <User className="w-6 h-6 text-blue-600 mr-2" />
                  <h2 className="text-xl font-semibold text-gray-900">Personal Information</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-500">Name</label>
                    <p className="text-lg font-semibold text-gray-900">{studentData?.name || 'N/A'}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Enrollment ID</label>
                    <p className="text-lg font-semibold text-gray-900">{studentData?.enrollmentId || session?.user?.userId}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Department</label>
                    <p className="text-lg font-semibold text-gray-900">{studentData?.department || 'N/A'}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Semester</label>
                    <p className="text-lg font-semibold text-gray-900">{studentData?.semester || 'N/A'}</p>
                  </div>
                </div>
              </div>

              {/* Attendance Summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white rounded-lg shadow-sm border p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-500">Total Classes</p>
                      <p className="text-3xl font-bold text-gray-900">{studentData?.attendance.totalClasses || 0}</p>
                    </div>
                    <BookOpen className="w-12 h-12 text-blue-600 opacity-20" />
                  </div>
                </div>
                
                <div className="bg-white rounded-lg shadow-sm border p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-500">Classes Attended</p>
                      <p className="text-3xl font-bold text-green-600">{studentData?.attendance.attendedClasses || 0}</p>
                    </div>
                    <CheckCircle className="w-12 h-12 text-green-600 opacity-20" />
                  </div>
                </div>
                
                <div className="bg-white rounded-lg shadow-sm border p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-500">Attendance Percentage</p>
                      <p className={`text-3xl font-bold ${attendanceStatus?.color || 'text-gray-900'}`}>
                        {studentData?.attendance.percentage.toFixed(1) || '0.0'}%
                      </p>
                      {attendanceStatus && (
                        <span className={`text-xs px-2 py-1 rounded-full ${attendanceStatus.bg} ${attendanceStatus.color}`}>
                          {attendanceStatus.status}
                        </span>
                      )}
                    </div>
                    <TrendingUp className="w-12 h-12 text-blue-600 opacity-20" />
                  </div>
                </div>
              </div>

              {/* Attendance Analytics Chart */}
              <div className="bg-white rounded-lg shadow-sm border p-6">
                <div className="flex items-center mb-4">
                  <BarChart3 className="w-6 h-6 text-blue-600 mr-2" />
                  <h2 className="text-xl font-semibold text-gray-900">Attendance Analytics</h2>
                </div>
                <AttendanceChart 
                  data={studentData?.attendance.subjectWise || []}
                  type="student"
                />
              </div>

              {/* Recent Attendance */}
              <div className="bg-white rounded-lg shadow-sm border p-6">
                <div className="flex items-center mb-4">
                  <Clock className="w-6 h-6 text-blue-600 mr-2" />
                  <h2 className="text-xl font-semibold text-gray-900">Recent Attendance</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Subject</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {studentData?.attendance.recentAttendance?.map((record, index) => (
                        <tr key={index}>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                            {new Date(record.date).toLocaleDateString()}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {record.subject}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              record.status === 'present' 
                                ? 'bg-green-100 text-green-800' 
                                : 'bg-red-100 text-red-800'
                            }`}>
                              {record.status === 'present' ? (
                                <CheckCircle className="w-3 h-3 mr-1" />
                              ) : (
                                <XCircle className="w-3 h-3 mr-1" />
                              )}
                              {record.status.charAt(0).toUpperCase() + record.status.slice(1)}
                            </span>
                          </td>
                        </tr>
                      )) || (
                        <tr>
                          <td colSpan={3} className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-center">
                            No attendance records found
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'attendance' && (
            <AttendanceMarking />
          )}

          {activeTab === 'timetable' && (
            <div className="space-y-6">
              <TimetableDisplay refreshTrigger={timetableRefreshTrigger} />
              <TimetableUpload onUploadSuccess={handleTimetableUploadSuccess} />
            </div>
          )}

          {activeTab === 'calculator' && (
            <div className="space-y-6">
              <RequiredAttendanceCalculator 
                currentAttendance={studentData?.attendance || {
                  totalClasses: 0,
                  attendedClasses: 0,
                  percentage: 0,
                  subjectWise: [],
                  recentAttendance: []
                }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
    </ErrorBoundary>
  );
}
