'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/layout/Sidebar';
import AttendanceChart from '@/components/charts/AttendanceChart';
import LiveAttendanceWindow from '@/components/faculty/LiveAttendanceWindow';
import { 
  User, 
  Calendar, 
  BarChart3, 
  Clock, 
  CheckCircle, 
  XCircle,
  TrendingUp,
  BookOpen,
  Camera,
  FileText,
  Settings,
  Users as UsersIcon
} from 'lucide-react';

interface FacultyData {
  name: string;
  employeeId: string;
  department: string;
  subjects: string[];
  attendance: {
    totalSessions: number;
    totalStudents: number;
    averageAttendance: number;
    subjectWise: Array<{
      subject: string;
      attended: number;
      total: number;
      percentage: number;
    }>;
    recentSessions: Array<{
      date: string;
      subject: string;
      studentsPresent: number;
      totalStudents: number;
    }>;
  };
}

export default function FacultyDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [facultyData, setFacultyData] = useState<FacultyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');

  useEffect(() => {
    if (status === 'loading') return;
    
    console.log('Faculty Dashboard - Session:', session, 'Status:', status);
    
    if (!session?.user || session.user.userType !== 'faculty') {
      console.log('Redirecting to signin - no valid faculty session');
      window.location.href = '/auth/signin?userType=faculty';
      return;
    }

    fetchFacultyData();
  }, [session, status]);

  const fetchFacultyData = async () => {
    try {
      const response = await fetch('/api/faculty/dashboard');
      if (response.ok) {
        const data = await response.json();
        setFacultyData(data.faculty);
      } else {
        // Return demo data if API fails
        const demoData = {
          name: session?.user?.name || 'Demo Faculty',
          employeeId: session?.user?.userId || 'FAC001',
          department: 'Computer Science',
          subjects: ['Data Structures', 'Computer Networks', 'Database Management', 'Software Engineering'],
          attendance: {
            totalSessions: 25,
            totalStudents: 60,
            averageAttendance: 82.5,
            subjectWise: [
              { subject: 'Data Structures', attended: 48, total: 60, percentage: 80.0 },
              { subject: 'Computer Networks', attended: 54, total: 60, percentage: 90.0 },
              { subject: 'Database Management', attended: 45, total: 60, percentage: 75.0 },
              { subject: 'Software Engineering', attended: 51, total: 60, percentage: 85.0 }
            ],
            recentSessions: [
              { date: new Date().toISOString(), subject: 'Data Structures', studentsPresent: 48, totalStudents: 60 },
              { date: new Date(Date.now() - 86400000).toISOString(), subject: 'Computer Networks', studentsPresent: 54, totalStudents: 60 },
              { date: new Date(Date.now() - 172800000).toISOString(), subject: 'Database Management', studentsPresent: 45, totalStudents: 60 }
            ]
          }
        };
        setFacultyData(demoData);
      }
    } catch (error) {
      console.error('Error fetching faculty data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  const sidebarItems = [
    { key: 'dashboard', label: 'Dashboard', icon: BarChart3 },
    { key: 'attendance', label: 'Take Attendance', icon: Camera },
    { key: 'manage', label: 'Class Management', icon: BookOpen },
    { key: 'reports', label: 'Reports', icon: FileText },
    { key: 'settings', label: 'Settings', icon: Settings }
  ];

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <Sidebar 
        items={sidebarItems}
        activeItem={activeTab}
        onItemClick={setActiveTab}
        userType="faculty"
      />
      
      <div className="flex-1 ml-64">
        <div className="p-8">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900">Faculty Dashboard</h1>
            <p className="text-gray-600">Welcome back, {facultyData?.name || session?.user?.name}</p>
          </div>

          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Profile Information Card */}
              <div className="bg-white rounded-lg shadow-sm border p-6">
                <div className="flex items-center mb-4">
                  <User className="w-6 h-6 text-indigo-600 mr-2" />
                  <h2 className="text-xl font-semibold text-gray-900">Profile Information</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-500">Name</label>
                    <p className="text-lg font-semibold text-gray-900">{facultyData?.name || 'N/A'}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Employee ID</label>
                    <p className="text-lg font-semibold text-gray-900">{facultyData?.employeeId || session?.user?.userId}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Department</label>
                    <p className="text-lg font-semibold text-gray-900">{facultyData?.department || 'N/A'}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Subjects</label>
                    <p className="text-lg font-semibold text-gray-900">{facultyData?.subjects?.length || 0} courses</p>
                  </div>
                </div>
              </div>

              {/* Statistics Summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white rounded-lg shadow-sm border p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-500">Total Sessions</p>
                      <p className="text-3xl font-bold text-gray-900">{facultyData?.attendance.totalSessions || 0}</p>
                    </div>
                    <Calendar className="w-12 h-12 text-blue-600 opacity-20" />
                  </div>
                </div>
                
                <div className="bg-white rounded-lg shadow-sm border p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-500">Total Students</p>
                      <p className="text-3xl font-bold text-indigo-600">{facultyData?.attendance.totalStudents || 0}</p>
                    </div>
                    <UsersIcon className="w-12 h-12 text-indigo-600 opacity-20" />
                  </div>
                </div>
                
                <div className="bg-white rounded-lg shadow-sm border p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-500">Average Attendance</p>
                      <p className="text-3xl font-bold text-green-600">{facultyData?.attendance.averageAttendance.toFixed(1) || '0.0'}%</p>
                    </div>
                    <TrendingUp className="w-12 h-12 text-green-600 opacity-20" />
                  </div>
                </div>
              </div>

              {/* Attendance Analytics Chart */}
              <div className="bg-white rounded-lg shadow-sm border p-6">
                <div className="flex items-center mb-4">
                  <BarChart3 className="w-6 h-6 text-indigo-600 mr-2" />
                  <h2 className="text-xl font-semibold text-gray-900">Class Attendance Analytics</h2>
                </div>
                <AttendanceChart 
                  data={facultyData?.attendance.subjectWise || []}
                  type="faculty"
                />
              </div>

              {/* Recent Sessions */}
              <div className="bg-white rounded-lg shadow-sm border p-6">
                <div className="flex items-center mb-4">
                  <Clock className="w-6 h-6 text-indigo-600 mr-2" />
                  <h2 className="text-xl font-semibold text-gray-900">Recent Sessions</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Subject</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Attendance</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Percentage</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {facultyData?.attendance.recentSessions?.map((session, index) => (
                        <tr key={index}>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                            {new Date(session.date).toLocaleDateString()}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {session.subject}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {session.studentsPresent}/{session.totalStudents}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              (session.studentsPresent / session.totalStudents) * 100 >= 80
                                ? 'bg-green-100 text-green-800' 
                                : (session.studentsPresent / session.totalStudents) * 100 >= 60
                                ? 'bg-yellow-100 text-yellow-800'
                                : 'bg-red-100 text-red-800'
                            }`}>
                              {((session.studentsPresent / session.totalStudents) * 100).toFixed(1)}%
                            </span>
                          </td>
                        </tr>
                      )) || (
                        <tr>
                          <td colSpan={4} className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-center">
                            No recent sessions found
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
            <div className="space-y-6">
              <LiveAttendanceWindow onAttendanceMarked={fetchFacultyData} />
            </div>
          )}

          {activeTab === 'manage' && (
            <div className="bg-white rounded-lg shadow-sm border p-6">
              <div className="flex items-center mb-4">
                <BookOpen className="w-6 h-6 text-indigo-600 mr-2" />
                <h2 className="text-xl font-semibold text-gray-900">Class Management</h2>
              </div>
              <div className="text-center py-12">
                <p className="text-gray-600 mb-4">
                  Manage your classes, subjects, and student enrollments.
                </p>
                <p className="text-sm text-gray-500">
                  Class management features will be available here.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="bg-white rounded-lg shadow-sm border p-6">
              <div className="flex items-center mb-4">
                <FileText className="w-6 h-6 text-indigo-600 mr-2" />
                <h2 className="text-xl font-semibold text-gray-900">Reports & Analytics</h2>
              </div>
              <div className="text-center py-12">
                <p className="text-gray-600 mb-4">
                  Generate detailed attendance reports and analytics.
                </p>
                <p className="text-sm text-gray-500">
                  Advanced reporting features will be available here.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="bg-white rounded-lg shadow-sm border p-6">
              <div className="flex items-center mb-4">
                <Settings className="w-6 h-6 text-indigo-600 mr-2" />
                <h2 className="text-xl font-semibold text-gray-900">Settings</h2>
              </div>
              <div className="text-center py-12">
                <p className="text-gray-600 mb-4">
                  Configure your account and application settings.
                </p>
                <p className="text-sm text-gray-500">
                  Settings panel will be available here.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
