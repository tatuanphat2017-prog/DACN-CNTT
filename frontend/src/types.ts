export type User = {
  id: number;
  username: string;
  fullName: string;
  email?: string | null;
  role: "Admin" | "Lecturer" | "Student";
};
export type Session = { accessToken: string; user: User };
export type Row = Record<string, any>;
