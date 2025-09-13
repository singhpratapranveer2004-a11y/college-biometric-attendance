import { DefaultSession, DefaultUser } from 'next-auth';
import { UserType } from './index';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      userType: UserType;
      userId: string; // enrollment_id or employee_id
    } & DefaultSession['user'];
  }

  interface User extends DefaultUser {
    userType: UserType;
    userId: string; // enrollment_id or employee_id
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    userType: UserType;
    userId: string;
  }
}
