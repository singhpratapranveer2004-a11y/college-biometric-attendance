'use client';

import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js';
import { Bar, Pie } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
);

interface SubjectAttendance {
  subject: string;
  attended: number;
  total: number;
  percentage: number;
}

interface AttendanceChartProps {
  data: SubjectAttendance[];
  type: 'student' | 'faculty';
  chartType?: 'bar' | 'pie';
}

export default function AttendanceChart({ 
  data, 
  type, 
  chartType = 'bar' 
}: AttendanceChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 bg-gray-50 rounded-lg">
        <div className="text-center">
          <div className="text-gray-400 mb-2">📊</div>
          <p className="text-gray-500">No attendance data available</p>
          <p className="text-sm text-gray-400">Charts will appear here once attendance is recorded</p>
        </div>
      </div>
    );
  }

  const barChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
      },
      title: {
        display: true,
        text: type === 'student' ? 'My Attendance by Subject' : 'Class Attendance Overview',
      },
      tooltip: {
        callbacks: {
          label: function(context: any) {
            const dataIndex = context.dataIndex;
            const subject = data[dataIndex];
            if (context.dataset.label === 'Attended') {
              return `Attended: ${subject.attended}/${subject.total} (${subject.percentage.toFixed(1)}%)`;
            } else {
              return `Absent: ${subject.total - subject.attended}/${subject.total}`;
            }
          }
        }
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          stepSize: 1
        },
        title: {
          display: true,
          text: 'Number of Classes'
        }
      },
      x: {
        title: {
          display: true,
          text: 'Subjects'
        }
      }
    },
  };

  const barChartData = {
    labels: data.map(item => item.subject),
    datasets: [
      {
        label: 'Attended',
        data: data.map(item => item.attended),
        backgroundColor: 'rgba(34, 197, 94, 0.8)',
        borderColor: 'rgba(34, 197, 94, 1)',
        borderWidth: 1,
      },
      {
        label: 'Absent',
        data: data.map(item => item.total - item.attended),
        backgroundColor: 'rgba(239, 68, 68, 0.8)',
        borderColor: 'rgba(239, 68, 68, 1)',
        borderWidth: 1,
      },
    ],
  };

  const pieChartData = {
    labels: data.map(item => item.subject),
    datasets: [
      {
        label: 'Attendance Percentage',
        data: data.map(item => item.percentage),
        backgroundColor: [
          'rgba(59, 130, 246, 0.8)',
          'rgba(34, 197, 94, 0.8)',
          'rgba(251, 191, 36, 0.8)',
          'rgba(168, 85, 247, 0.8)',
          'rgba(236, 72, 153, 0.8)',
          'rgba(20, 184, 166, 0.8)',
          'rgba(239, 68, 68, 0.8)',
          'rgba(156, 163, 175, 0.8)',
        ],
        borderColor: [
          'rgba(59, 130, 246, 1)',
          'rgba(34, 197, 94, 1)',
          'rgba(251, 191, 36, 1)',
          'rgba(168, 85, 247, 1)',
          'rgba(236, 72, 153, 1)',
          'rgba(20, 184, 166, 1)',
          'rgba(239, 68, 68, 1)',
          'rgba(156, 163, 175, 1)',
        ],
        borderWidth: 2,
      },
    ],
  };

  const pieChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'right' as const,
      },
      title: {
        display: true,
        text: 'Attendance Distribution by Subject',
      },
      tooltip: {
        callbacks: {
          label: function(context: any) {
            const dataIndex = context.dataIndex;
            const subject = data[dataIndex];
            return `${subject.subject}: ${subject.percentage.toFixed(1)}% (${subject.attended}/${subject.total})`;
          }
        }
      }
    },
  };

  return (
    <div className="space-y-4">
      {/* Chart Type Selector */}
      <div className="flex justify-end">
        <div className="flex bg-gray-100 rounded-lg p-1">
          <button
            onClick={() => {}}
            className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
              chartType === 'bar'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Bar Chart
          </button>
          <button
            onClick={() => {}}
            className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
              chartType === 'pie'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Pie Chart
          </button>
        </div>
      </div>

      {/* Chart Container */}
      <div className="h-96">
        {chartType === 'bar' ? (
          <Bar data={barChartData} options={barChartOptions} />
        ) : (
          <Pie data={pieChartData} options={pieChartOptions} />
        )}
      </div>

      {/* Statistics Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-gray-200">
        <div className="text-center">
          <p className="text-2xl font-bold text-blue-600">
            {data.reduce((acc, item) => acc + item.total, 0)}
          </p>
          <p className="text-sm text-gray-600">Total Classes</p>
        </div>
        <div className="text-center">
          <p className="text-2xl font-bold text-green-600">
            {data.reduce((acc, item) => acc + item.attended, 0)}
          </p>
          <p className="text-sm text-gray-600">Attended</p>
        </div>
        <div className="text-center">
          <p className="text-2xl font-bold text-red-600">
            {data.reduce((acc, item) => acc + (item.total - item.attended), 0)}
          </p>
          <p className="text-sm text-gray-600">Missed</p>
        </div>
        <div className="text-center">
          <p className="text-2xl font-bold text-purple-600">
            {data.length > 0 
              ? ((data.reduce((acc, item) => acc + item.attended, 0) / 
                 data.reduce((acc, item) => acc + item.total, 0)) * 100).toFixed(1)
              : '0.0'
            }%
          </p>
          <p className="text-sm text-gray-600">Overall</p>
        </div>
      </div>
    </div>
  );
}
