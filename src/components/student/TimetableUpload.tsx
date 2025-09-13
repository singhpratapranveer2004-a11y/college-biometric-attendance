'use client';

import React, { useState, useCallback } from 'react';
import { Upload, FileText, AlertCircle, CheckCircle, Download, Calendar, FileImage, Eye } from 'lucide-react';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';
// Dynamic import for PDF.js to avoid server-side issues
let pdfjsLib: any = null;

// Configure PDF.js worker only on client side
const initializePdfJs = async () => {
  if (typeof window !== 'undefined' && !pdfjsLib) {
    pdfjsLib = await import('pdfjs-dist/build/pdf');
    pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;
  }
  return pdfjsLib;
};

interface TimetableEntry {
  day: string;
  time: string;
  subject: string;
  faculty: string;
  room: string;
}

interface TimetableUploadProps {
  onUploadSuccess: () => void;
}

export default function TimetableUpload({ onUploadSuccess }: TimetableUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [uploadMessage, setUploadMessage] = useState('');
  const [previewData, setPreviewData] = useState<TimetableEntry[]>([]);
  const [showPreview, setShowPreview] = useState(false);

  /**
   * Validates and normalizes timetable data from various sources
   * Supports flexible column naming and formats
   * @param data - Raw data array from CSV/Excel/PDF
   * @returns Array of validated timetable entries
   */
  const validateTimetableData = (data: any[]): TimetableEntry[] => {
    const validEntries: TimetableEntry[] = [];
    
    data.forEach((row, index) => {
      // Skip header row for structured data
      if (index === 0 && typeof row === 'object' && Object.keys(row).some(key => 
        key.toLowerCase().includes('day') || key.toLowerCase().includes('time')
      )) {
        return;
      }
      
      const entry: any = {};
      
      // Handle different data formats
      if (typeof row === 'object') {
        // Structured data (CSV/Excel)
        const keys = Object.keys(row);
        keys.forEach(key => {
          const lowerKey = key.toLowerCase().trim();
          const value = row[key];
          
          // Enhanced field mapping with multiple variations
          if (lowerKey.includes('day') || lowerKey.includes('weekday')) {
            entry.day = value;
          }
          if (lowerKey.includes('time') || lowerKey.includes('period') || lowerKey.includes('slot')) {
            entry.time = value;
          }
          if (lowerKey.includes('subject') || lowerKey.includes('course') || lowerKey.includes('class')) {
            entry.subject = value;
          }
          if (lowerKey.includes('faculty') || lowerKey.includes('teacher') || 
              lowerKey.includes('instructor') || lowerKey.includes('prof')) {
            entry.faculty = value;
          }
          if (lowerKey.includes('room') || lowerKey.includes('venue') || 
              lowerKey.includes('location') || lowerKey.includes('hall')) {
            entry.room = value;
          }
        });
      } else if (typeof row === 'string') {
        // Text data from PDF - attempt to parse
        const parsedEntry = parseTimetableText(row);
        if (parsedEntry) {
          Object.assign(entry, parsedEntry);
        }
      }

      // Validate and normalize required fields
      if (entry.day && entry.time && entry.subject) {
        const normalizedEntry = {
          day: normalizeDayName(String(entry.day).trim()),
          time: normalizeTimeFormat(String(entry.time).trim()),
          subject: String(entry.subject).trim(),
          faculty: entry.faculty ? String(entry.faculty).trim() : 'TBD',
          room: entry.room ? String(entry.room).trim() : 'TBD'
        };
        
        // Additional validation
        if (normalizedEntry.day && normalizedEntry.time && normalizedEntry.subject) {
          validEntries.push(normalizedEntry);
        }
      }
    });

    return validEntries;
  };

  /**
   * Normalizes day names to standard format
   */
  const normalizeDayName = (day: string): string => {
    const dayMap: { [key: string]: string } = {
      'mon': 'Monday', 'monday': 'Monday',
      'tue': 'Tuesday', 'tuesday': 'Tuesday', 'tues': 'Tuesday',
      'wed': 'Wednesday', 'wednesday': 'Wednesday',
      'thu': 'Thursday', 'thursday': 'Thursday', 'thurs': 'Thursday',
      'fri': 'Friday', 'friday': 'Friday',
      'sat': 'Saturday', 'saturday': 'Saturday',
      'sun': 'Sunday', 'sunday': 'Sunday'
    };
    
    const normalized = day.toLowerCase().trim();
    return dayMap[normalized] || day;
  };

  /**
   * Normalizes time format to standard HH:MM-HH:MM format
   */
  const normalizeTimeFormat = (time: string): string => {
    // Handle various time formats
    let normalized = time.trim();
    
    // Convert 12-hour to 24-hour format if needed
    if (/\d{1,2}:\d{2}\s*(AM|PM)/i.test(normalized)) {
      normalized = convertTo24Hour(normalized);
    }
    
    // Ensure range format (add end time if only start time provided)
    if (!/\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2}/.test(normalized)) {
      const match = normalized.match(/(\d{1,2}:\d{2})/);
      if (match) {
        const startTime = match[1];
        const [hours, minutes] = startTime.split(':').map(Number);
        const endHours = hours + 1; // Assume 1-hour duration
        normalized = `${startTime}-${String(endHours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
      }
    }
    
    return normalized;
  };

  /**
   * Converts 12-hour time format to 24-hour format
   */
  const convertTo24Hour = (time12h: string): string => {
    const [time, modifier] = time12h.split(/(AM|PM)/i);
    let [hours, minutes] = time.trim().split(':');
    
    if (hours === '12') {
      hours = '00';
    }
    
    if (modifier && modifier.toUpperCase() === 'PM') {
      hours = String(parseInt(hours, 10) + 12);
    }
    
    return `${hours.padStart(2, '0')}:${minutes}`;
  };

  /**
   * Attempts to parse timetable information from plain text (PDF)
   */
  const parseTimetableText = (text: string): Partial<TimetableEntry> | null => {
    // This is a basic parser - can be enhanced based on specific PDF formats
    const lines = text.split('\n').map(line => line.trim()).filter(Boolean);
    
    for (const line of lines) {
      // Look for patterns like "Monday 9:00-10:00 Mathematics Dr. Smith Room 101"
      const pattern = /(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday).*?(\d{1,2}:\d{2}[-–]\d{1,2}:\d{2})\s+([A-Za-z\s]+)\s*([A-Za-z\.\s]*?)\s*(Room\s*\w+|\w+\s*\d+)?/i;
      const match = line.match(pattern);
      
      if (match) {
        return {
          day: match[1],
          time: match[2],
          subject: match[3]?.trim(),
          faculty: match[4]?.trim() || 'TBD',
          room: match[5]?.trim() || 'TBD'
        };
      }
    }
    
    return null;
  };

  /**
   * Processes uploaded files based on their type (CSV, Excel, PDF)
   * Extracts timetable data and validates it
   * @param file - The uploaded file
   */
  const processFile = useCallback(async (file: File) => {
    const fileExtension = file.name.split('.').pop()?.toLowerCase();
    
    try {
      setUploadStatus('idle');
      setUploadMessage('Processing file...');
      
      let validData: TimetableEntry[] = [];
      
      if (fileExtension === 'csv') {
        // Parse CSV file
        validData = await processCsvFile(file);
      } else if (fileExtension === 'xlsx' || fileExtension === 'xls') {
        // Parse Excel file
        validData = await processExcelFile(file);
      } else if (fileExtension === 'pdf') {
        // Parse PDF file
        validData = await processPdfFile(file);
      } else {
        setUploadStatus('error');
        setUploadMessage('Please upload a CSV, Excel (.xlsx, .xls), or PDF file');
        return;
      }
      
      // Handle validation results
      if (validData.length > 0) {
        setPreviewData(validData);
        setShowPreview(true);
        setUploadStatus('idle');
        setUploadMessage(`Preview: ${validData.length} timetable entries found`);
      } else {
        setUploadStatus('error');
        setUploadMessage('No valid timetable entries found in the file. Please check the format.');
      }
    } catch (error: any) {
      console.error('File processing error:', error);
      setUploadStatus('error');
      setUploadMessage(error.message || 'Error processing file. Please try again.');
    }
  }, []);

  /**
   * Processes CSV files
   */
  const processCsvFile = (file: File): Promise<TimetableEntry[]> => {
    return new Promise((resolve, reject) => {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          try {
            const validData = validateTimetableData(results.data);
            resolve(validData);
          } catch (error) {
            reject(new Error('Error parsing CSV file'));
          }
        },
        error: (error) => {
          reject(new Error('Error reading CSV file: ' + error.message));
        }
      });
    });
  };

  /**
   * Processes Excel files
   */
  const processExcelFile = (file: File): Promise<TimetableEntry[]> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const sheetName = workbook.SheetNames[0];
          const sheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json(sheet);
          
          const validData = validateTimetableData(jsonData);
          resolve(validData);
        } catch (error) {
          reject(new Error('Error parsing Excel file'));
        }
      };
      reader.onerror = () => {
        reject(new Error('Error reading Excel file'));
      };
      reader.readAsArrayBuffer(file);
    });
  };

  /**
   * Processes PDF files using PDF.js
   * Extracts text content and attempts to parse timetable data
   */
  const processPdfFile = async (file: File): Promise<TimetableEntry[]> => {
    try {
      const pdfjs = await initializePdfJs();
      if (!pdfjs) {
        throw new Error('PDF.js is not available on the server side');
      }
      
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
      
      let fullText = '';
      const pageTexts: string[] = [];
      
      // Extract text from all pages
      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();
        
        let pageText = '';
        textContent.items.forEach((item: any) => {
          if (item.str) {
            pageText += item.str + ' ';
          }
        });
        
        pageTexts.push(pageText);
        fullText += pageText + '\n';
      }
      
      // Attempt multiple parsing strategies
      let validData = attemptPdfParsing(fullText, pageTexts);
      
      return validData;
    } catch (error) {
      throw new Error('Error processing PDF file. Please ensure the PDF contains readable timetable data.');
    }
  };

  /**
   * Attempts various parsing strategies for PDF content
   */
  const attemptPdfParsing = (fullText: string, pageTexts: string[]): TimetableEntry[] => {
    let validData: TimetableEntry[] = [];
    
    // Strategy 1: Line-by-line parsing
    const lines = fullText.split('\n').filter(line => line.trim().length > 0);
    const parsedFromLines = validateTimetableData(lines);
    validData = validData.concat(parsedFromLines);
    
    // Strategy 2: Table-like structure detection
    const tableData = extractTableFromPdf(fullText);
    if (tableData.length > 0) {
      const parsedFromTable = validateTimetableData(tableData);
      validData = validData.concat(parsedFromTable);
    }
    
    // Strategy 3: Pattern-based extraction
    const patternData = extractPatternsFromPdf(fullText);
    if (patternData.length > 0) {
      const parsedFromPatterns = validateTimetableData(patternData);
      validData = validData.concat(parsedFromPatterns);
    }
    
    // Remove duplicates based on day, time, and subject
    const uniqueData = validData.filter((item, index, array) => 
      index === array.findIndex(t => 
        t.day === item.day && t.time === item.time && t.subject === item.subject
      )
    );
    
    return uniqueData;
  };

  /**
   * Extracts table-like structures from PDF text
   */
  const extractTableFromPdf = (text: string): any[] => {
    const tableData: any[] = [];
    const lines = text.split('\n');
    
    let headerFound = false;
    let headers: string[] = [];
    
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      
      // Look for header row
      if (!headerFound && /day|time|subject|course/i.test(trimmed)) {
        headers = trimmed.split(/\s{2,}|\t/).map(h => h.trim());
        headerFound = true;
        continue;
      }
      
      // Parse data rows if headers found
      if (headerFound && headers.length > 0) {
        const values = trimmed.split(/\s{2,}|\t/).map(v => v.trim());
        if (values.length >= 3) { // At least day, time, subject
          const rowData: any = {};
          headers.forEach((header, index) => {
            if (values[index]) {
              rowData[header] = values[index];
            }
          });
          tableData.push(rowData);
        }
      }
    }
    
    return tableData;
  };

  /**
   * Extracts timetable data using regex patterns
   */
  const extractPatternsFromPdf = (text: string): any[] => {
    const patternData: any[] = [];
    const lines = text.split(/[\n\r]+/);
    
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      
      // Pattern for: Day Time Subject Faculty Room
      const dayTimePattern = /(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\s+(\d{1,2}:?\d{0,2}\s*(?:AM|PM)?\s*[-–]?\s*\d{0,2}:?\d{0,2}\s*(?:AM|PM)?)\s+(.+)/i;
      const match = trimmed.match(dayTimePattern);
      
      if (match) {
        const [, day, time, rest] = match;
        const parts = rest.split(/\s{2,}/).map(p => p.trim()).filter(Boolean);
        
        patternData.push({
          day: day,
          time: time,
          subject: parts[0] || 'Unknown',
          faculty: parts[1] || 'TBD',
          room: parts[2] || 'TBD'
        });
      }
    }
    
    return patternData;
  };

  /**
   * Handles file upload from input element
   */
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadStatus('idle');
    setUploadMessage('');
    setShowPreview(false);
    
    // Validate file size (max 10MB for PDFs, 5MB for others)
    const maxSize = file.name.toLowerCase().endsWith('.pdf') ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
    if (file.size > maxSize) {
      setUploadStatus('error');
      setUploadMessage(`File size must be less than ${maxSize / (1024 * 1024)}MB`);
      setUploading(false);
      return;
    }

    // Validate file type
    const allowedTypes = ['.csv', '.xlsx', '.xls', '.pdf'];
    const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!allowedTypes.includes(fileExtension)) {
      setUploadStatus('error');
      setUploadMessage('Please upload a CSV, Excel (.xlsx, .xls), or PDF file');
      setUploading(false);
      return;
    }

    try {
      await processFile(file);
    } catch (error) {
      console.error('File upload error:', error);
    } finally {
      setUploading(false);
    }
  };

  const handleDragOver = (event: React.DragEvent) => {
    event.preventDefault();
  };

  /**
   * Handles drag and drop file upload
   */
  const handleDrop = async (event: React.DragEvent) => {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file) {
      const fakeEvent = {
        target: { files: [file] }
      } as React.ChangeEvent<HTMLInputElement>;
      await handleFileUpload(fakeEvent);
    }
  };

  const confirmUpload = async () => {
    if (previewData.length === 0) return;

    setUploading(true);
    try {
      const response = await fetch('/api/student/timetable', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ timetable: previewData }),
      });

      const result = await response.json();

      if (response.ok) {
        setUploadStatus('success');
        setUploadMessage('Timetable uploaded successfully!');
        setShowPreview(false);
        setPreviewData([]);
        onUploadSuccess();
      } else {
        setUploadStatus('error');
        setUploadMessage(result.error || 'Failed to upload timetable');
      }
    } catch (error) {
      setUploadStatus('error');
      setUploadMessage('Network error. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const downloadSample = () => {
    const sampleData = [
      ['Day', 'Time', 'Subject', 'Faculty', 'Room'],
      ['Monday', '09:00-10:00', 'Mathematics', 'Dr. Smith', 'Room 101'],
      ['Monday', '10:00-11:00', 'Physics', 'Dr. Johnson', 'Lab 201'],
      ['Tuesday', '09:00-10:00', 'Chemistry', 'Dr. Brown', 'Lab 301'],
      ['Tuesday', '11:00-12:00', 'Computer Science', 'Prof. Davis', 'Room 102'],
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(sampleData);
    XLSX.utils.book_append_sheet(wb, ws, 'Timetable');
    XLSX.writeFile(wb, 'sample-timetable.xlsx');
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center">
          <Calendar className="w-6 h-6 text-blue-600 mr-2" />
          <h2 className="text-xl font-semibold text-gray-900">Timetable Management</h2>
        </div>
        <button
          onClick={downloadSample}
          className="flex items-center px-4 py-2 text-sm text-blue-600 bg-blue-50 rounded-md hover:bg-blue-100 transition-colors"
        >
          <Download className="w-4 h-4 mr-2" />
          Download Sample
        </button>
      </div>

      {/* Upload Status Messages */}
      {uploadMessage && (
        <div className={`mb-6 p-4 rounded-lg border ${
          uploadStatus === 'success' 
            ? 'bg-green-50 border-green-200 text-green-800' 
            : uploadStatus === 'error'
            ? 'bg-red-50 border-red-200 text-red-800'
            : 'bg-blue-50 border-blue-200 text-blue-800'
        }`}>
          <div className="flex items-center">
            {uploadStatus === 'success' && <CheckCircle className="w-5 h-5 mr-2" />}
            {uploadStatus === 'error' && <AlertCircle className="w-5 h-5 mr-2" />}
            {uploadStatus === 'idle' && <FileText className="w-5 h-5 mr-2" />}
            <span>{uploadMessage}</span>
          </div>
        </div>
      )}

      {/* File Upload Area */}
      {!showPreview && (
        <div
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          className="border-2 border-dashed border-gray-300 rounded-lg p-12 text-center hover:border-blue-400 transition-colors"
        >
          <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            Upload Timetable
          </h3>
          <p className="text-gray-600 mb-4">
            Drag and drop your CSV, Excel, or PDF file here, or click to browse
          </p>
          <input
            type="file"
            accept=".csv,.xlsx,.xls,.pdf"
            onChange={handleFileUpload}
            className="hidden"
            id="timetable-upload"
            disabled={uploading}
          />
          <label
            htmlFor="timetable-upload"
            className="inline-block px-6 py-3 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 cursor-pointer transition-colors disabled:opacity-50"
          >
            {uploading ? 'Processing...' : 'Choose File'}
          </label>
          <p className="text-sm text-gray-500 mt-4">
            Supported formats: CSV, Excel (.xlsx, .xls), PDF • Max size: 5MB (10MB for PDFs)
          </p>
        </div>
      )}

      {/* Preview Table */}
      {showPreview && previewData.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900">
              Preview ({previewData.length} entries)
            </h3>
            <div className="space-x-2">
              <button
                onClick={() => {
                  setShowPreview(false);
                  setPreviewData([]);
                  setUploadMessage('');
                }}
                className="px-4 py-2 text-sm text-gray-600 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmUpload}
                disabled={uploading}
                className="px-4 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {uploading ? 'Uploading...' : 'Confirm Upload'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Day
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Time
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Subject
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Faculty
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Room
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {previewData.slice(0, 10).map((entry, index) => (
                  <tr key={index}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {entry.day}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {entry.time}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {entry.subject}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {entry.faculty}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {entry.room}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {previewData.length > 10 && (
              <div className="text-center py-4 text-sm text-gray-500">
                ... and {previewData.length - 10} more entries
              </div>
            )}
          </div>
        </div>
      )}

      {/* Instructions */}
      <div className="mt-8 bg-gray-50 rounded-lg p-4">
        <h4 className="font-semibold text-gray-900 mb-2">File Format Instructions</h4>
        <div className="text-sm text-gray-600 space-y-1">
          <p>• <strong>Required columns:</strong> Day, Time, Subject</p>
          <p>• <strong>Optional columns:</strong> Faculty, Room</p>
          <p>• <strong>Day format:</strong> Monday, Tuesday, etc.</p>
          <p>• <strong>Time format:</strong> 09:00-10:00, 2:00 PM - 3:00 PM, etc.</p>
          <p>• <strong>Subject:</strong> Course or subject name</p>
        </div>
      </div>
    </div>
  );
}
