import type { BatchRecord, ProgramConfig, Student } from './rpk';

export type UserRole = 'owner' | 'admin' | 'trainer';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface BatchTrainerAssignment {
  id: string;
  batch_id: string;
  trainer_id: string;
  assigned_by: string | null;
  assigned_at: string;
}

export interface CloudBatchRow {
  id: string;
  nama_batch: string;
  program_config: ProgramConfig;
  source_local_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CloudStudentRow {
  id: string;
  batch_id: string;
  nama: string;
  no_kp: string;
  cu_marks: Student['cuMarks'];
  core_abilities: Student['coreAbilities'];
  latihan_industri: Student['latihanIndustri'];
  source_local_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface EnrichedBatchRecord extends BatchRecord {
  namaBatch: string;
  sourceLocalId?: string | null;
  updatedAt: string;
  trainerIds: string[];
}

export type NavigationTab =
  | 'dashboard'
  | 'batches'
  | 'trainers'
  | 'admins'
  | 'users'
  | 'assignments'
  | 'students'
  | 'cu-management'
  | 'cu-entry'
  | 'reports'
  | 'settings';

export interface ActivitySummaryItem {
  id: string;
  type: 'batch' | 'student' | 'assignment';
  title: string;
  subtitle: string;
  timestamp: string;
  batchId?: string;
}

export interface LocalWorkspaceInspection {
  found: boolean;
  storageKey: string;
  batchCount: number;
  studentCount: number;
  cuCount: number;
  batches: Array<{
    id: string;
    noBatch: string;
    namaPB: string;
    namaProgramNOSS: string;
    studentCount: number;
    cuCount: number;
  }>;
  rawError?: string;
}

export interface MigrationPlan {
  newBatches: BatchRecord[];
  existingBatches: Array<{
    localBatch: BatchRecord;
    cloudBatchId: string;
  }>;
  newStudents: Array<{
    batchId: string;
    localBatchNo: string;
    student: Student;
  }>;
  existingStudents: Array<{
    batchId: string;
    localBatchNo: string;
    localStudent: Student;
    cloudStudentId: string;
  }>;
}

export interface MigrationResult {
  batchesCreated: number;
  batchesUpdated: number;
  batchesSkipped: number;
  studentsCreated: number;
  studentsUpdated: number;
  studentsSkipped: number;
  errors: string[];
  completedAt: string;
}
