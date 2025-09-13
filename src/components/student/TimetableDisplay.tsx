'use client';

import React, { useState, useEffect } from 'react';
import { 
  Calendar, 
  Clock, 
  BookOpen, 
  User, 
  MapPin, 
  RefreshCw, 
  Filter, 
  ChevronLeft, 
  ChevronRight,
  Eye,
  EyeOff,
  Search,
  X
} from 'lucide-react';

// Interface for timetable entry
interface TimetableEntry {
  id: string;
  time: string;
  subject: string;
  faculty: string;
  room: string;
  created_at: string;
}

// Interface for organized timetable data
interface OrganizedTimetable {
  [day: string]: TimetableEntry[];
}

// Interface for component props
interface TimetableDisplayProps {
  refreshTrigger?: number; // Used to trigger refresh from parent component
}

/**
 * TimetableDisplay Component
 * 
 * Displays student's timetable in an organized, interactive format
 * Supports multiple view modes, filtering, and responsive design
 * 
 * Features:
 * - Weekly view with day-by-day breakdown
 * - Daily view for focused viewing
 * - Subject filtering and search
 * - Responsive design for mobile/desktop
 * - Real-time updates
 */
export default function TimetableDisplay({ refreshTrigger }: TimetableDisplayProps) {
  // State management
  const [timetable, setTimetable] = useState<OrganizedTimetable>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  const [viewMode, setViewMode] = useState<'week' | 'day'>('week');
  const [selectedDay, setSelectedDay] = useState<string>('Monday');
  const [searchTerm, setSearchTerm] = useState('');
  const [showEmptyDays, setShowEmptyDays] = useState(true);
  const [totalEntries, setTotalEntries] = useState(0);

  // Days of the week
  const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  /**
   * Fetches timetable data from the API
   * Handles loading states and error conditions
   */
  const fetchTimetable = async () => {
    try {
      setLoading(true);
      setError('');

      const response = await fetch('/api/student/timetable');
      const result = await response.json();

      if (response.ok && result.success) {
        setTimetable(result.data.timetable || {});
        setTotalEntries(result.data.total_entries || 0);
      } else {
        setError(result.error || 'Failed to load timetable');
        setTimetable({});
        setTotalEntries(0);
      }
    } catch (err) {
      console.error('Timetable fetch error:', err);
      setError('Network error. Please try again.');
      setTimetable({});
      setTotalEntries(0);
    } finally {
      setLoading(false);
    }
  };

  // Effect to fetch timetable on component mount and refresh trigger
  useEffect(() => {
    fetchTimetable();
  }, [refreshTrigger]);

  /**
   * Filters entries based on search term
   * Searches in subject, faculty, and room fields
   */
  const filterEntries = (entries: TimetableEntry[]): TimetableEntry[] => {
    if (!searchTerm.trim()) return entries;

    const searchLower = searchTerm.toLowerCase();
    return entries.filter(entry =>
      entry.subject.toLowerCase().includes(searchLower) ||
      entry.faculty.toLowerCase().includes(searchLower) ||
      entry.room.toLowerCase().includes(searchLower)
    );
  };

  /**
   * Gets the next day for navigation
   */
  const getNextDay = (currentDay: string): string => {
    const currentIndex = daysOfWeek.indexOf(currentDay);
    return daysOfWeek[(currentIndex + 1) % daysOfWeek.length];
  };

  /**
   * Gets the previous day for navigation
   */
  const getPreviousDay = (currentDay: string): string => {
    const currentIndex = daysOfWeek.indexOf(currentDay);
    return daysOfWeek[(currentIndex - 1 + daysOfWeek.length) % daysOfWeek.length];
  };

  /**
   * Formats time for display
   * Handles various time formats and makes them consistent
   */
  const formatTime = (time: string): string => {
    // If time is already in a good format, return as is
    if (time.includes('-')) return time;
    
    // Otherwise, try to format it nicely
    try {
      return time.replace(/(\d{1,2}):(\d{2})/g, '$1:$2');
    } catch {
      return time;
    }
  };

  /**
   * Gets the color scheme for a subject (consistent across the app)
   */
  const getSubjectColor = (subject: string): string => {
    const colors = [
      'bg-blue-100 text-blue-800 border-blue-200',
      'bg-green-100 text-green-800 border-green-200',
      'bg-purple-100 text-purple-800 border-purple-200',
      'bg-orange-100 text-orange-800 border-orange-200',
      'bg-pink-100 text-pink-800 border-pink-200',
      'bg-indigo-100 text-indigo-800 border-indigo-200',
    ];
    
    // Use a simple hash of the subject name to get consistent colors
    const hash = subject.split('').reduce((a, b) => a + b.charCodeAt(0), 0);
    return colors[hash % colors.length];
  };

  /**
   * Renders a single timetable entry card
   */
  const renderTimetableEntry = (entry: TimetableEntry, compact: boolean = false) => (
    <div
      key={entry.id}
      className={`border rounded-lg p-3 transition-all duration-200 hover:shadow-md ${
        getSubjectColor(entry.subject)
      } ${compact ? 'mb-2' : 'mb-3'}`}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <h4 className={`font-semibold ${compact ? 'text-sm' : 'text-base'} mb-1 truncate`}>
            {entry.subject}
          </h4>
          <div className={`space-y-1 ${compact ? 'text-xs' : 'text-sm'} opacity-75`}>
            <div className="flex items-center">
              <Clock className="w-3 h-3 mr-1" />
              <span>{formatTime(entry.time)}</span>
            </div>
            {entry.faculty !== 'TBD' && (
              <div className="flex items-center">
                <User className="w-3 h-3 mr-1" />
                <span className="truncate">{entry.faculty}</span>
              </div>
            )}
            {entry.room !== 'TBD' && (
              <div className="flex items-center">
                <MapPin className="w-3 h-3 mr-1" />
                <span>{entry.room}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  /**
   * Renders the weekly view
   */
  const renderWeeklyView = () => (
    <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
      {daysOfWeek.map(day => {
        const dayEntries = filterEntries(timetable[day] || []);
        const hasEntries = dayEntries.length > 0;
        
        // Skip empty days if showEmptyDays is false
        if (!hasEntries && !showEmptyDays) return null;

        return (
          <div key={day} className="bg-white rounded-lg shadow-sm border p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center">
                <Calendar className="w-5 h-5 mr-2 text-blue-600" />
                {day}
              </h3>
              <span className="text-sm text-gray-500">
                {dayEntries.length} {dayEntries.length === 1 ? 'class' : 'classes'}
              </span>
            </div>

            {hasEntries ? (
              <div className="space-y-3">
                {dayEntries.map(entry => renderTimetableEntry(entry, true))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No classes scheduled</p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  /**
   * Renders the daily view
   */
  const renderDailyView = () => {
    const dayEntries = filterEntries(timetable[selectedDay] || []);

    return (
      <div className="bg-white rounded-lg shadow-sm border">
        {/* Day Navigation Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div className="flex items-center space-x-4">
            <button
              onClick={() => setSelectedDay(getPreviousDay(selectedDay))}
              className="p-2 rounded-full hover:bg-gray-100 transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h2 className="text-2xl font-bold text-gray-900 flex items-center">
              <Calendar className="w-6 h-6 mr-3 text-blue-600" />
              {selectedDay}
            </h2>
            <button
              onClick={() => setSelectedDay(getNextDay(selectedDay))}
              className="p-2 rounded-full hover:bg-gray-100 transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
          <div className="text-sm text-gray-500">
            {dayEntries.length} {dayEntries.length === 1 ? 'class' : 'classes'}
          </div>
        </div>

        {/* Day Content */}
        <div className="p-6">
          {dayEntries.length > 0 ? (
            <div className="space-y-4">
              {dayEntries.map(entry => renderTimetableEntry(entry))}
            </div>
          ) : (
            <div className="text-center py-12 text-gray-500">
              <BookOpen className="w-16 h-16 mx-auto mb-4 opacity-50" />
              <h3 className="text-lg font-medium mb-2">No classes scheduled</h3>
              <p className="text-sm">You have no classes scheduled for {selectedDay}</p>
            </div>
          )}
        </div>
      </div>
    );
  };

  // Loading state
  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow-sm border p-8">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-4" />
          <p className="text-gray-600">Loading your timetable...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="bg-white rounded-lg shadow-sm border p-8">
        <div className="text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <X className="w-8 h-8 text-red-600" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">Error Loading Timetable</h3>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={fetchTimetable}
            className="inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Try Again
          </button>
        </div>
      </div>
    );
  }

  // Empty state
  if (totalEntries === 0) {
    return (
      <div className="bg-white rounded-lg shadow-sm border p-8">
        <div className="text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Calendar className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Timetable Found</h3>
          <p className="text-gray-600 mb-4">
            You haven't uploaded your timetable yet. Upload your timetable to see your class schedule here.
          </p>
        </div>
      </div>
    );
  }

  // Main render
  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="bg-white rounded-lg shadow-sm border p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
          {/* Title and Stats */}
          <div>
            <h2 className="text-xl font-semibold text-gray-900 mb-1">Your Timetable</h2>
            <p className="text-sm text-gray-600">
              {totalEntries} total classes across the week
            </p>
          </div>

          {/* Controls */}
          <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search subjects, faculty, rooms..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2"
                >
                  <X className="w-4 h-4 text-gray-400 hover:text-gray-600" />
                </button>
              )}
            </div>

            {/* View Toggle */}
            <div className="flex bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => setViewMode('week')}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  viewMode === 'week'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Week View
              </button>
              <button
                onClick={() => setViewMode('day')}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  viewMode === 'day'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Day View
              </button>
            </div>

            {/* Options */}
            {viewMode === 'week' && (
              <button
                onClick={() => setShowEmptyDays(!showEmptyDays)}
                className="flex items-center px-3 py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors"
              >
                {showEmptyDays ? <EyeOff className="w-4 h-4 mr-2" /> : <Eye className="w-4 h-4 mr-2" />}
                {showEmptyDays ? 'Hide' : 'Show'} Empty Days
              </button>
            )}

            {/* Refresh */}
            <button
              onClick={fetchTimetable}
              className="flex items-center px-3 py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Timetable Content */}
      {viewMode === 'week' ? renderWeeklyView() : renderDailyView()}
    </div>
  );
}
