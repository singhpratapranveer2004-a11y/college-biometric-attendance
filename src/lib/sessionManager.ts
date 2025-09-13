import { AttendanceSession } from '@/types';

// Singleton session manager for active attendance sessions
class SessionManager {
  private activeSessions = new Map<string, AttendanceSession>();

  // Get all active sessions
  getAllSessions(): AttendanceSession[] {
    return Array.from(this.activeSessions.values());
  }

  // Get all active sessions (alias for compatibility)
  getAllActiveSessions(): AttendanceSession[] {
    return Array.from(this.activeSessions.values()).filter(session => session.is_active);
  }

  // Get session by ID
  getSession(sessionId: string): AttendanceSession | undefined {
    return this.activeSessions.get(sessionId);
  }

  // Get active session by faculty ID
  getSessionByFacultyId(facultyId: string): AttendanceSession | undefined {
    return Array.from(this.activeSessions.values())
      .find(session => session.faculty_id === facultyId && session.is_active);
  }

  // Add a new session
  addSession(session: AttendanceSession): void {
    this.activeSessions.set(session.id, session);
  }

  // Update an existing session
  updateSession(sessionId: string, updates: Partial<AttendanceSession>): boolean {
    const session = this.activeSessions.get(sessionId);
    if (session) {
      Object.assign(session, updates);
      this.activeSessions.set(sessionId, session);
      return true;
    }
    return false;
  }

  // Remove a session
  removeSession(sessionId: string): boolean {
    return this.activeSessions.delete(sessionId);
  }

  // End a session (mark as inactive but keep in memory briefly)
  endSession(sessionId: string): boolean {
    const session = this.activeSessions.get(sessionId);
    if (session) {
      session.is_active = false;
      session.end_time = new Date();
      
      // Remove from active sessions after a delay to allow final operations
      setTimeout(() => {
        this.activeSessions.delete(sessionId);
      }, 30000); // 30 seconds
      
      return true;
    }
    return false;
  }

  // Add attendee to session
  addAttendee(sessionId: string, attendee: {
    student_id: string;
    student_name: string;
    marked_at: Date;
  }): boolean {
    const session = this.activeSessions.get(sessionId);
    if (session) {
      session.attendees.push(attendee);
      this.activeSessions.set(sessionId, session);
      return true;
    }
    return false;
  }

  // Check if student already marked attendance in session
  isStudentMarked(sessionId: string, studentId: string): boolean {
    const session = this.activeSessions.get(sessionId);
    if (session) {
      return session.attendees.some(attendee => attendee.student_id === studentId);
    }
    return false;
  }

  // Clean up expired sessions (sessions older than 24 hours)
  cleanupExpiredSessions(): number {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    let cleaned = 0;

    for (const [sessionId, session] of this.activeSessions.entries()) {
      if (session.start_time < twentyFourHoursAgo) {
        this.activeSessions.delete(sessionId);
        cleaned++;
      }
    }

    return cleaned;
  }

  // Get session statistics
  getSessionStats(sessionId: string): {
    attendeeCount: number;
    duration: number;
    isActive: boolean;
  } | null {
    const session = this.activeSessions.get(sessionId);
    if (session) {
      const endTime = session.end_time || new Date();
      return {
        attendeeCount: session.attendees.length,
        duration: endTime.getTime() - session.start_time.getTime(),
        isActive: session.is_active
      };
    }
    return null;
  }
}

// Create a singleton instance
const sessionManager = new SessionManager();

// Cleanup expired sessions every hour
if (typeof window === 'undefined') { // Only run on server
  setInterval(() => {
    const cleaned = sessionManager.cleanupExpiredSessions();
    if (cleaned > 0) {
      console.log(`Cleaned up ${cleaned} expired attendance sessions`);
    }
  }, 60 * 60 * 1000); // 1 hour
}

export default sessionManager;
