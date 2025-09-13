'use client';

import React, { useState, useEffect } from 'react';
import { Calculator, TrendingUp, AlertTriangle, CheckCircle, Target } from 'lucide-react';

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
}

interface RequiredAttendanceCalculatorProps {
  currentAttendance: AttendanceData;
}

export default function RequiredAttendanceCalculator({ 
  currentAttendance 
}: RequiredAttendanceCalculatorProps) {
  const [targetPercentage, setTargetPercentage] = useState(75);
  const [futureLectures, setFutureLectures] = useState(10);
  const [calculations, setCalculations] = useState({
    required: 0,
    canMiss: 0,
    status: 'safe' as 'safe' | 'warning' | 'critical'
  });

  useEffect(() => {
    calculateRequiredAttendance();
  }, [targetPercentage, futureLectures, currentAttendance]);

  const calculateRequiredAttendance = () => {
    const { attendedClasses, totalClasses } = currentAttendance;
    const targetPerc = targetPercentage / 100;

    // Calculate minimum required classes to attend out of future lectures
    const totalFutureClasses = totalClasses + futureLectures;
    const minRequiredTotal = Math.ceil(totalFutureClasses * targetPerc);
    const requiredFromFuture = Math.max(0, minRequiredTotal - attendedClasses);

    // Calculate how many classes can be missed
    const maxMissable = futureLectures - requiredFromFuture;

    // Determine status
    let status: 'safe' | 'warning' | 'critical' = 'safe';
    if (currentAttendance.percentage < targetPercentage) {
      if (requiredFromFuture > futureLectures) {
        status = 'critical';
      } else if (requiredFromFuture > futureLectures * 0.8) {
        status = 'warning';
      }
    }

    setCalculations({
      required: requiredFromFuture,
      canMiss: Math.max(0, maxMissable),
      status
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'safe': return 'text-green-600';
      case 'warning': return 'text-yellow-600';
      case 'critical': return 'text-red-600';
      default: return 'text-gray-600';
    }
  };

  const getStatusBg = (status: string) => {
    switch (status) {
      case 'safe': return 'bg-green-50 border-green-200';
      case 'warning': return 'bg-yellow-50 border-yellow-200';
      case 'critical': return 'bg-red-50 border-red-200';
      default: return 'bg-gray-50 border-gray-200';
    }
  };

  const getStatusMessage = () => {
    const { required, canMiss, status } = calculations;
    
    if (status === 'critical') {
      return `Critical: You need to attend ${required} out of ${futureLectures} future lectures to reach ${targetPercentage}%. This may not be possible!`;
    } else if (status === 'warning') {
      return `Warning: You need to attend ${required} out of ${futureLectures} future lectures to maintain ${targetPercentage}%.`;
    } else {
      return `Good: You can miss up to ${canMiss} future lectures and still maintain ${targetPercentage}%.`;
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border p-6">
      <div className="flex items-center mb-6">
        <Calculator className="w-6 h-6 text-blue-600 mr-2" />
        <h2 className="text-xl font-semibold text-gray-900">Attendance Calculator</h2>
      </div>

      {/* Current Status */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-blue-50 p-4 rounded-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-blue-600">Current Attendance</p>
              <p className="text-2xl font-bold text-blue-700">
                {currentAttendance.percentage.toFixed(1)}%
              </p>
              <p className="text-xs text-blue-600">
                {currentAttendance.attendedClasses}/{currentAttendance.totalClasses} classes
              </p>
            </div>
            <TrendingUp className="w-8 h-8 text-blue-600 opacity-20" />
          </div>
        </div>

        <div className="bg-gray-50 p-4 rounded-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Classes</p>
              <p className="text-2xl font-bold text-gray-700">
                {currentAttendance.totalClasses}
              </p>
              <p className="text-xs text-gray-600">Conducted so far</p>
            </div>
            <Target className="w-8 h-8 text-gray-600 opacity-20" />
          </div>
        </div>

        <div className="bg-green-50 p-4 rounded-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-green-600">Classes Attended</p>
              <p className="text-2xl font-bold text-green-700">
                {currentAttendance.attendedClasses}
              </p>
              <p className="text-xs text-green-600">Present in class</p>
            </div>
            <CheckCircle className="w-8 h-8 text-green-600 opacity-20" />
          </div>
        </div>
      </div>

      {/* Calculator Controls */}
      <div className="bg-gray-50 p-4 rounded-lg mb-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Calculator Settings</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Target Attendance (%)
            </label>
            <input
              type="number"
              value={targetPercentage}
              onChange={(e) => setTargetPercentage(Number(e.target.value))}
              min={0}
              max={100}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
            <p className="text-xs text-gray-500 mt-1">Minimum required attendance</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Estimated Future Lectures
            </label>
            <input
              type="number"
              value={futureLectures}
              onChange={(e) => setFutureLectures(Number(e.target.value))}
              min={0}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
            <p className="text-xs text-gray-500 mt-1">Expected upcoming lectures</p>
          </div>
        </div>
      </div>

      {/* Results */}
      <div className={`p-4 rounded-lg border-2 mb-6 ${getStatusBg(calculations.status)}`}>
        <div className="flex items-start">
          {calculations.status === 'critical' && (
            <AlertTriangle className="w-6 h-6 text-red-600 mr-3 flex-shrink-0 mt-0.5" />
          )}
          {calculations.status === 'warning' && (
            <AlertTriangle className="w-6 h-6 text-yellow-600 mr-3 flex-shrink-0 mt-0.5" />
          )}
          {calculations.status === 'safe' && (
            <CheckCircle className="w-6 h-6 text-green-600 mr-3 flex-shrink-0 mt-0.5" />
          )}
          <div className="flex-1">
            <h4 className={`font-semibold mb-2 ${getStatusColor(calculations.status)}`}>
              {calculations.status === 'critical' ? 'Critical Status' : 
               calculations.status === 'warning' ? 'Warning Status' : 
               'Safe Status'}
            </h4>
            <p className={`text-sm ${getStatusColor(calculations.status)}`}>
              {getStatusMessage()}
            </p>
          </div>
        </div>
      </div>

      {/* Detailed Calculations */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-blue-50 p-4 rounded-lg">
          <h4 className="font-semibold text-blue-900 mb-2">Must Attend</h4>
          <div className="flex items-center">
            <span className="text-3xl font-bold text-blue-700 mr-2">
              {calculations.required}
            </span>
            <div>
              <p className="text-sm text-blue-600">out of {futureLectures}</p>
              <p className="text-xs text-blue-500">future lectures</p>
            </div>
          </div>
        </div>

        <div className="bg-green-50 p-4 rounded-lg">
          <h4 className="font-semibold text-green-900 mb-2">Can Miss</h4>
          <div className="flex items-center">
            <span className="text-3xl font-bold text-green-700 mr-2">
              {calculations.canMiss}
            </span>
            <div>
              <p className="text-sm text-green-600">future lectures</p>
              <p className="text-xs text-green-500">while maintaining target</p>
            </div>
          </div>
        </div>
      </div>

      {/* Subject-wise breakdown */}
      {currentAttendance.subjectWise.length > 0 && (
        <div className="mt-6">
          <h4 className="font-semibold text-gray-900 mb-3">Subject-wise Breakdown</h4>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Subject
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Attended/Total
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Percentage
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {currentAttendance.subjectWise.map((subject, index) => (
                  <tr key={index}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {subject.subject}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {subject.attended}/{subject.total}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {subject.percentage.toFixed(1)}%
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        subject.percentage >= targetPercentage
                          ? 'bg-green-100 text-green-800'
                          : subject.percentage >= targetPercentage * 0.9
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {subject.percentage >= targetPercentage 
                          ? 'Good' 
                          : subject.percentage >= targetPercentage * 0.9
                          ? 'Warning'
                          : 'Critical'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
