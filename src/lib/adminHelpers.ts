// src/lib/adminHelpers.ts
import { supabase } from './supabaseClient';
import { sanitizeErrorMessage } from './security';

export type AcademicLevel = 'DIPLOMA' | 'DEGREE';
export type AccountStatus = 'ACTIVE' | 'DISABLED';
export type BranchStatus = 'ACTIVE' | 'INACTIVE';

export interface PostgrestErrorLike {
  message?: string;
  code?: string;
}

export interface BranchRow {
  id: string;
  academic_level: AcademicLevel;
  branch_name: string;
  branch_code: string;
  description: string | null;
  status: BranchStatus;
  created_at: string;
  updated_at?: string;
}

export interface AdminProfileRow {
  id: string;
  email: string;
  role: string;
  account_status?: AccountStatus;
  must_change_password?: boolean;
  disabled_at?: string | null;
  last_login_at?: string | null;
  created_at?: string | null;
}

export interface AdminHodRow {
  id: string;
  user_id?: string | null;
  name: string;
  email: string;
  department: string | null;
  employee_id?: string | null;
  academic_level?: AcademicLevel | null;
  branch_id?: string | null;
  account_status?: AccountStatus;
  status_updated_at?: string | null;
  created_at?: string | null;
}

export interface AdminFacultyRow {
  id: string;
  name: string;
  email: string;
  department: string | null;
  employee_id?: string | null;
  designation?: string | null;
  account_status?: 'ACTIVE' | 'INACTIVE';
  academic_level?: AcademicLevel | null;
  branch_id?: string | null;
  created_at?: string | null;
}

export interface AdminStudentRow {
  id: string;
  roll_no: string;
  name: string;
  email: string | null;
  year: string;
  branch: string;
  semester: string;
  class_name: string;
  attendance_percentage: number;
  is_defaulter: boolean;
  status?: 'ACTIVE' | 'INACTIVE';
  academic_level?: AcademicLevel | null;
  branch_id?: string | null;
  student_code?: string | null;
  user_id?: string | null;
  credential_issued_at?: string | null;
  recovery_version?: number;
  created_at?: string | null;
}

export interface AdminSubjectAllocationRow {
  id: string;
  faculty_id: string;
  subject_name: string;
  subject_code: string | null;
  year: string;
  branch: string;
  semester: string;
  class_name: string;
  academic_level?: AcademicLevel | null;
  branch_id?: string | null;
  status?: string;
}

export interface AdminTimetableRow {
  id: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  subject_name: string;
  faculty_id: string | null;
  classroom_id: string | null;
  year: string;
  branch: string;
  semester: string;
  class_name: string;
  academic_level?: AcademicLevel | null;
  branch_id?: string | null;
}

export interface AdminTheorySessionRow {
  id: string;
  faculty_id: string;
  subject_name: string;
  year: string;
  branch: string;
  semester: string;
  class_name: string;
  lecture_date: string;
  start_time: string;
  end_time: string;
  session_status?: 'SCHEDULED' | 'CONDUCTED' | 'CANCELLED';
  academic_level?: AcademicLevel | null;
  branch_id?: string | null;
}

export interface AdminTheoryRecordRow {
  session_id: string;
  student_id: string;
  status: 'PRESENT' | 'ABSENT';
}

export interface AdminPracticalRow {
  id: string;
  faculty_id: string;
  title: string;
  subject_name: string;
  year: string;
  branch: string;
  semester: string;
  class_name: string;
  practical_date: string;
  practical_time: string;
  max_marks: number;
  session_status?: 'SCHEDULED' | 'CONDUCTED' | 'CANCELLED';
  academic_level?: AcademicLevel | null;
  branch_id?: string | null;
}

export interface AdminPracticalAttendanceRow {
  practical_id: string;
  student_id: string;
  status: 'PRESENT' | 'ABSENT';
}

export interface AdminHodAssignmentRow {
  id: string;
  hod_id: string;
  branch_id: string;
  is_current: boolean;
  assigned_by: string | null;
  assigned_at: string;
  unassigned_by: string | null;
  unassigned_at: string | null;
  notes: string | null;
}

export interface AdminHodAuditRow {
  id: string;
  hod_id: string | null;
  action: string;
  branch_id: string | null;
  actor_id: string | null;
  actor_email: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export const STANDARD_BRANCH_CATALOG: {
  academic_level: AcademicLevel;
  branch_name: string;
  branch_code: string;
}[] = [
  { academic_level: 'DIPLOMA', branch_name: 'Computer', branch_code: 'DIP-COMP' },
  { academic_level: 'DIPLOMA', branch_name: 'IF', branch_code: 'DIP-IF' },
  { academic_level: 'DIPLOMA', branch_name: 'AIML', branch_code: 'DIP-AIML' },
  { academic_level: 'DIPLOMA', branch_name: 'Civil', branch_code: 'DIP-CIVIL' },
  { academic_level: 'DIPLOMA', branch_name: 'Mechanical', branch_code: 'DIP-MECH' },
  { academic_level: 'DIPLOMA', branch_name: 'DESH', branch_code: 'DIP-DESH' },
  { academic_level: 'DEGREE', branch_name: 'Computer', branch_code: 'DEG-COMP' },
  { academic_level: 'DEGREE', branch_name: 'AIML', branch_code: 'DEG-AIML' },
  { academic_level: 'DEGREE', branch_name: 'CS-IOT', branch_code: 'DEG-CSIOT' },
  { academic_level: 'DEGREE', branch_name: 'Mechanical', branch_code: 'DEG-MECH' },
  { academic_level: 'DEGREE', branch_name: 'Civil', branch_code: 'DEG-CIVIL' },
  { academic_level: 'DEGREE', branch_name: 'EXTC', branch_code: 'DEG-EXTC' },
];

export function normKey(v?: string | null): string {
  return (v ?? '').trim().toLowerCase();
}

export function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function isMissingRelationError(err: PostgrestErrorLike | null): boolean {
  if (!err) return false;
  const msg = (err.message ?? '').toLowerCase();
  return err.code === '42P01' || err.code === 'PGRST205' || msg.includes('does not exist') || msg.includes('schema cache');
}

export function isMissingColumnError(err: PostgrestErrorLike | null): boolean {
  if (!err) return false;
  const msg = (err.message ?? '').toLowerCase();
  return err.code === '42703' || (msg.includes('column') && msg.includes('does not exist'));
}

export async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: PostgrestErrorLike | null }>,
  pageSize = 1000
): Promise<{ data: T[]; error: PostgrestErrorLike | null }> {
  const rows: T[] = [];
  let from = 0;
  while (true) {
    const to = from + pageSize - 1;
    const res = await fetchPage(from, to);
    if (res.error) return { data: rows, error: res.error };
    const batch = (res.data ?? []) as T[];
    rows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }
  return { data: rows, error: null };
}

export async function fetchByIdsChunked<T>(
  ids: string[],
  fetchChunkPage: (chunk: string[], from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: PostgrestErrorLike | null }>,
  chunkSize = 60
): Promise<{ data: T[]; error: PostgrestErrorLike | null }> {
  if (ids.length === 0) return { data: [], error: null };
  const rows: T[] = [];
  for (let i = 0; i < ids.length; i += chunkSize) {
    const chunk = ids.slice(i, i + chunkSize);
    const res = await fetchAllPages<T>((from, to) => fetchChunkPage(chunk, from, to));
    if (res.error) return { data: rows, error: res.error };
    rows.push(...res.data);
  }
  return { data: rows, error: null };
}

export async function fetchBranchesSafe(): Promise<{
  data: BranchRow[];
  migrationPending: boolean;
  error: string | null;
}> {
  const res = await fetchAllPages<BranchRow>((from, to) =>
    supabase
      .from('branches')
      .select('id,academic_level,branch_name,branch_code,description,status,created_at,updated_at')
      .order('academic_level')
      .order('branch_name')
      .range(from, to)
  );
  if (isMissingRelationError(res.error)) {
    return { data: [], migrationPending: true, error: null };
  }
  if (res.error) {
    return {
      data: [],
      migrationPending: false,
      error: sanitizeErrorMessage(res.error, 'Unable to load branch master list.'),
    };
  }
  return { data: res.data, migrationPending: false, error: null };
}

export async function fetchHodsSafe(): Promise<{ data: AdminHodRow[]; error: string | null }> {
  const extRes = await fetchAllPages<AdminHodRow>((from, to) =>
    supabase
      .from('hods')
      .select('id,user_id,name,email,department,employee_id,academic_level,branch_id,account_status,status_updated_at,created_at')
      .order('name')
      .order('id')
      .range(from, to)
  );
  if (!extRes.error) return { data: extRes.data, error: null };
  if (isMissingColumnError(extRes.error)) {
    const fbRes = await fetchAllPages<AdminHodRow>((from, to) =>
      supabase.from('hods').select('id,name,email,department,created_at').order('name').order('id').range(from, to)
    );
    return {
      data: fbRes.data.map((h) => ({ ...h, account_status: 'ACTIVE' })),
      error: fbRes.error ? sanitizeErrorMessage(fbRes.error, 'Unable to load HOD records.') : null,
    };
  }
  return { data: [], error: sanitizeErrorMessage(extRes.error, 'Unable to load HOD records.') };
}

export async function fetchProfilesSafe(): Promise<{ data: AdminProfileRow[]; error: string | null }> {
  const extRes = await fetchAllPages<AdminProfileRow>((from, to) =>
    supabase
      .from('profiles')
      .select('id,email,role,account_status,must_change_password,disabled_at,last_login_at,created_at')
      .order('email')
      .order('id')
      .range(from, to)
  );
  if (!extRes.error) return { data: extRes.data, error: null };
  if (isMissingColumnError(extRes.error)) {
    const fbRes = await fetchAllPages<AdminProfileRow>((from, to) =>
      supabase.from('profiles').select('id,email,role,created_at').order('email').order('id').range(from, to)
    );
    return {
      data: fbRes.data.map((p) => ({ ...p, account_status: 'ACTIVE' })),
      error: fbRes.error ? sanitizeErrorMessage(fbRes.error, 'Unable to load user profiles.') : null,
    };
  }
  return { data: [], error: sanitizeErrorMessage(extRes.error, 'Unable to load user profiles.') };
}

export async function fetchFacultySafe(): Promise<{ data: AdminFacultyRow[]; error: string | null }> {
  const extRes = await fetchAllPages<AdminFacultyRow>((from, to) =>
    supabase
      .from('faculty')
      .select('id,name,email,department,employee_id,designation,account_status,academic_level,branch_id,created_at')
      .order('name')
      .order('id')
      .range(from, to)
  );
  if (!extRes.error) return { data: extRes.data, error: null };
  if (isMissingColumnError(extRes.error)) {
    const fbRes = await fetchAllPages<AdminFacultyRow>((from, to) =>
      supabase.from('faculty').select('id,name,email,department,created_at').order('name').order('id').range(from, to)
    );
    return {
      data: fbRes.data.map((f) => ({ ...f, account_status: 'ACTIVE' })),
      error: fbRes.error ? sanitizeErrorMessage(fbRes.error, 'Unable to load faculty records.') : null,
    };
  }
  return { data: [], error: sanitizeErrorMessage(extRes.error, 'Unable to load faculty records.') };
}

export async function fetchStudentsSafe(): Promise<{ data: AdminStudentRow[]; error: string | null }> {
  const withAuthCols = await fetchAllPages<AdminStudentRow>((from, to) =>
    supabase
      .from('students')
      .select(
        'id,roll_no,name,email,year,branch,semester,class_name,attendance_percentage,is_defaulter,status,academic_level,branch_id,student_code,user_id,credential_issued_at,recovery_version,created_at'
      )
      .order('roll_no')
      .order('id')
      .range(from, to)
  );
  if (!withAuthCols.error) return { data: withAuthCols.data, error: null };

  if (isMissingColumnError(withAuthCols.error)) {
    const extRes = await fetchAllPages<AdminStudentRow>((from, to) =>
      supabase
        .from('students')
        .select(
          'id,roll_no,name,email,year,branch,semester,class_name,attendance_percentage,is_defaulter,status,academic_level,branch_id,created_at'
        )
        .order('roll_no')
        .order('id')
        .range(from, to)
    );
    if (!extRes.error) return { data: extRes.data, error: null };
    if (isMissingColumnError(extRes.error)) {
      const fbRes = await fetchAllPages<AdminStudentRow>((from, to) =>
        supabase
          .from('students')
          .select('id,roll_no,name,email,year,branch,semester,class_name,attendance_percentage,is_defaulter,created_at')
          .order('roll_no')
          .order('id')
          .range(from, to)
      );
      return {
        data: fbRes.data.map((s) => ({ ...s, status: 'ACTIVE' })),
        error: fbRes.error ? sanitizeErrorMessage(fbRes.error, 'Unable to load student records.') : null,
      };
    }
    return { data: [], error: sanitizeErrorMessage(extRes.error, 'Unable to load student records.') };
  }
  return { data: [], error: sanitizeErrorMessage(withAuthCols.error, 'Unable to load student records.') };
}

export async function fetchInstituteName(): Promise<string> {
  const { data } = await supabase.from('campus_settings').select('campus_name').limit(1).maybeSingle();
  return (data?.campus_name ?? '').trim() || 'E-Institute';
}

/**
 * Resolves a record (`student`, `faculty`, `hod`, `session`, `timetable`) to its unambiguous
 * BranchRow so shared branch names like Diploma Computer vs Degree Computer are NEVER double-counted.
 */
export function resolveRecordBranch(
  record: { branch_id?: string | null; academic_level?: string | null; branchName?: string | null },
  branches: BranchRow[]
): BranchRow | null {
  if (record.branch_id) {
    const direct = branches.find((b) => b.id === record.branch_id);
    if (direct) return direct;
  }

  const nameKey = normKey(record.branchName);
  if (!nameKey) return null;

  const level = record.academic_level?.trim().toUpperCase();
  if (level === 'DIPLOMA' || level === 'DEGREE') {
    return (
      branches.find(
        (b) => b.academic_level === level && normKey(b.branch_name) === nameKey
      ) ?? null
    );
  }

  // Only match by name alone when the branch name exists in at most one academic level (e.g., IF, DESH, CS-IOT, EXTC).
  const candidates = branches.filter((b) => normKey(b.branch_name) === nameKey);
  if (candidates.length === 1) return candidates[0];

  return null;
}

/** Infers known academic level cleanly from branch match or unambiguous name without guessing shared names. */
export function inferAcademicLevel(
  record: { branch_id?: string | null; academic_level?: string | null; branchName?: string | null },
  branches: BranchRow[]
): AcademicLevel | 'UNASSIGNED' {
  const explicit = record.academic_level?.trim().toUpperCase();
  if (explicit === 'DIPLOMA' || explicit === 'DEGREE') return explicit;

  const matched = resolveRecordBranch(record, branches);
  if (matched) return matched.academic_level;

  return 'UNASSIGNED';
}

export function getBranchesForLevel(
  branches: BranchRow[],
  level: AcademicLevel | 'ALL' | '',
  options?: { includeInactive?: boolean }
): BranchRow[] {
  const includeInactive = options?.includeInactive ?? false;
  return branches.filter((b) => {
    if (!includeInactive && b.status !== 'ACTIVE') return false;
    if (level === 'DIPLOMA' || level === 'DEGREE') return b.academic_level === level;
    return true;
  });
}

export function formatBranchLabel(branch: Pick<BranchRow, 'academic_level' | 'branch_name' | 'branch_code'>, withLevel = false): string {
  const core = branch.branch_code ? `${branch.branch_name} (${branch.branch_code})` : branch.branch_name;
  return withLevel ? `${branch.academic_level === 'DIPLOMA' ? 'Diploma' : 'Degree'} · ${core}` : core;
}

/** Strict comparison preventing Diploma Computer from matching Degree Computer when course context exists. */
export function isSameCourseBranch(
  a: { branch_id?: string | null; academic_level?: string | null; branchName?: string | null },
  b: { branch_id?: string | null; academic_level?: string | null; branchName?: string | null },
  branches: BranchRow[]
): boolean {
  const resA = resolveRecordBranch(a, branches);
  const resB = resolveRecordBranch(b, branches);
  if (resA && resB) return resA.id === resB.id;

  const lvlA = a.academic_level?.trim().toUpperCase();
  const lvlB = b.academic_level?.trim().toUpperCase();
  if ((lvlA === 'DIPLOMA' || lvlA === 'DEGREE') && (lvlB === 'DIPLOMA' || lvlB === 'DEGREE') && lvlA !== lvlB) {
    return false;
  }
  if (resA && (lvlB === 'DIPLOMA' || lvlB === 'DEGREE') && resA.academic_level !== lvlB) return false;
  if (resB && (lvlA === 'DIPLOMA' || lvlA === 'DEGREE') && resB.academic_level !== lvlA) return false;

  const nameA = normKey(a.branchName ?? resA?.branch_name);
  const nameB = normKey(b.branchName ?? resB?.branch_name);
  return Boolean(nameA && nameB && nameA === nameB);
}

export function formatDateShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTimeShort(iso?: string | null): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
