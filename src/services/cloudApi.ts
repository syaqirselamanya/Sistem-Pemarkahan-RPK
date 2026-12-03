import { requireSupabase } from '../lib/supabaseClient';
import type {
  ActivitySummaryItem,
  BatchTrainerAssignment,
  CloudBatchRow,
  CloudStudentRow,
  EnrichedBatchRecord,
  MigrationPlan,
  MigrationResult,
  UserProfile,
  UserRole,
} from '../types/auth';
import type { BatchRecord, ProgramConfig, Student } from '../types/rpk';
import { normalizeAppState } from '../utils/batchManager';
import { computeAssignmentDiff } from '../utils/rbac';

function mapStudentRowToStudent(row: CloudStudentRow): Student {
  return {
    id: row.id,
    nama: row.nama,
    noKP: row.no_kp,
    cuMarks: row.cu_marks ?? {},
    coreAbilities: row.core_abilities,
    latihanIndustri: row.latihan_industri,
  };
}

function mapCloudToEnrichedBatch(
  batchRow: CloudBatchRow,
  studentsForBatch: CloudStudentRow[],
  assignmentsForBatch: BatchTrainerAssignment[],
): EnrichedBatchRecord {
  const normalized = normalizeAppState({
    config: batchRow.program_config,
    students: studentsForBatch.map(mapStudentRowToStudent),
  });

  return {
    id: batchRow.id,
    namaBatch: batchRow.nama_batch || `Batch ${normalized.config.noBatch}`,
    createdAt: batchRow.created_at,
    updatedAt: batchRow.updated_at,
    sourceLocalId: batchRow.source_local_id,
    config: normalized.config,
    students: normalized.students,
    trainerIds: assignmentsForBatch.map((a) => a.trainer_id),
  };
}

export interface CloudWorkspaceSnapshot {
  batches: EnrichedBatchRecord[];
  assignments: BatchTrainerAssignment[];
  profiles: UserProfile[];
  activities: ActivitySummaryItem[];
}

export async function fetchCloudWorkspace(
  currentUser: UserProfile,
): Promise<CloudWorkspaceSnapshot> {
  const sb = requireSupabase();

  const [batchesRes, studentsRes, assignmentsRes, profilesRes] =
    await Promise.all([
      sb.from('batches').select('*').order('created_at', { ascending: true }),
      sb.from('students').select('*').order('created_at', { ascending: true }),
      sb
        .from('batch_trainers')
        .select('*')
        .order('assigned_at', { ascending: false }),
      currentUser.role === 'owner' || currentUser.role === 'admin'
        ? sb.from('profiles').select('*').order('created_at', { ascending: true })
        : sb.from('profiles').select('*').eq('id', currentUser.id),
    ]);

  if (batchesRes.error) throw new Error(batchesRes.error.message);
  if (studentsRes.error) throw new Error(studentsRes.error.message);
  if (assignmentsRes.error) throw new Error(assignmentsRes.error.message);
  if (profilesRes.error) throw new Error(profilesRes.error.message);

  const batchRows = (batchesRes.data ?? []) as CloudBatchRow[];
  const studentRows = (studentsRes.data ?? []) as CloudStudentRow[];
  const assignments = (assignmentsRes.data ?? []) as BatchTrainerAssignment[];
  const profiles = (profilesRes.data ?? []) as UserProfile[];

  const studentsByBatch = new Map<string, CloudStudentRow[]>();
  for (const row of studentRows) {
    const list = studentsByBatch.get(row.batch_id) ?? [];
    list.push(row);
    studentsByBatch.set(row.batch_id, list);
  }

  const assignmentsByBatch = new Map<string, BatchTrainerAssignment[]>();
  for (const row of assignments) {
    const list = assignmentsByBatch.get(row.batch_id) ?? [];
    list.push(row);
    assignmentsByBatch.set(row.batch_id, list);
  }

  const batches = batchRows.map((row) =>
    mapCloudToEnrichedBatch(
      row,
      studentsByBatch.get(row.id) ?? [],
      assignmentsByBatch.get(row.id) ?? [],
    ),
  );

  // Build recent activity timeline from updated_at timestamps
  const batchNameMap = new Map(
    batches.map((b) => [b.id, `Batch ${b.config.noBatch}`]),
  );
  const profileNameMap = new Map(profiles.map((p) => [p.id, p.full_name]));

  const activities: ActivitySummaryItem[] = [
    ...studentRows.slice(-15).map((s) => ({
      id: `student-${s.id}-${s.updated_at}`,
      type: 'student' as const,
      title: `Penilaian / profil ${s.nama}`,
      subtitle: `${batchNameMap.get(s.batch_id) ?? 'Batch'} · No. KP ${s.no_kp || '-'}`,
      timestamp: s.updated_at,
      batchId: s.batch_id,
    })),
    ...batchRows.slice(-10).map((b) => ({
      id: `batch-${b.id}-${b.updated_at}`,
      type: 'batch' as const,
      title: `Kemaskini konfigurasi ${b.nama_batch}`,
      subtitle: b.program_config?.namaProgramNOSS || 'Konfigurasi batch & CU',
      timestamp: b.updated_at,
      batchId: b.id,
    })),
    ...assignments.slice(0, 10).map((a) => ({
      id: `assign-${a.id}`,
      type: 'assignment' as const,
      title: `Assignment Trainer ke ${batchNameMap.get(a.batch_id) ?? 'Batch'}`,
      subtitle: profileNameMap.get(a.trainer_id)
        ? `Trainer: ${profileNameMap.get(a.trainer_id)}`
        : 'Rekod assignment trainer',
      timestamp: a.assigned_at,
      batchId: a.batch_id,
    })),
  ]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 12);

  return { batches, assignments, profiles, activities };
}

export async function createCloudBatch(
  batch: BatchRecord,
  createdBy: string,
  trainerIds: string[],
  sourceLocalId?: string,
): Promise<void> {
  const sb = requireSupabase();
  const { error: batchErr } = await sb.from('batches').insert({
    id: batch.id,
    nama_batch: `Batch ${batch.config.noBatch}`,
    program_config: batch.config,
    source_local_id: sourceLocalId ?? null,
    created_by: createdBy,
  });
  if (batchErr) throw new Error(batchErr.message);

  if (trainerIds.length > 0) {
    const rows = Array.from(new Set(trainerIds)).map((trainerId) => ({
      batch_id: batch.id,
      trainer_id: trainerId,
      assigned_by: createdBy,
    }));
    const { error: assignErr } = await sb.from('batch_trainers').insert(rows);
    if (assignErr) throw new Error(assignErr.message);
  }
}

export async function updateCloudBatchConfig(
  batchId: string,
  config: ProgramConfig,
): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb
    .from('batches')
    .update({
      nama_batch: `Batch ${config.noBatch}`,
      program_config: config,
    })
    .eq('id', batchId);
  if (error) throw new Error(error.message);
}

export async function deleteCloudBatch(batchId: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('batches').delete().eq('id', batchId);
  if (error) throw new Error(error.message);
}

export async function syncBatchTrainerAssignments(
  batchId: string,
  currentTrainerIds: string[],
  nextTrainerIds: string[],
  assignedBy: string,
): Promise<void> {
  const sb = requireSupabase();
  const { toAdd, toRemove } = computeAssignmentDiff(
    currentTrainerIds,
    nextTrainerIds,
  );

  if (toRemove.length > 0) {
    const { error: delErr } = await sb
      .from('batch_trainers')
      .delete()
      .eq('batch_id', batchId)
      .in('trainer_id', toRemove);
    if (delErr) throw new Error(delErr.message);
  }

  if (toAdd.length > 0) {
    const { error: insErr } = await sb.from('batch_trainers').insert(
      toAdd.map((trainerId) => ({
        batch_id: batchId,
        trainer_id: trainerId,
        assigned_by: assignedBy,
      })),
    );
    if (insErr) throw new Error(insErr.message);
  }
}

export async function upsertCloudStudent(
  batchId: string,
  student: Student,
  sourceLocalId?: string,
): Promise<void> {
  const sb = requireSupabase();
  const payload: Record<string, unknown> = {
    id: student.id,
    batch_id: batchId,
    nama: student.nama,
    no_kp: student.noKP,
    cu_marks: student.cuMarks,
    core_abilities: student.coreAbilities,
    latihan_industri: student.latihanIndustri,
  };
  if (sourceLocalId !== undefined) {
    payload.source_local_id = sourceLocalId;
  }

  const { error } = await sb
    .from('students')
    .upsert(payload, { onConflict: 'id' });
  if (error) throw new Error(error.message);
}

export async function bulkInsertCloudStudents(
  batchId: string,
  students: Student[],
): Promise<void> {
  if (students.length === 0) return;
  const sb = requireSupabase();
  const rows = students.map((s) => ({
    id: s.id,
    batch_id: batchId,
    nama: s.nama,
    no_kp: s.noKP,
    cu_marks: s.cuMarks,
    core_abilities: s.coreAbilities,
    latihan_industri: s.latihanIndustri,
  }));
  const { error } = await sb
    .from('students')
    .upsert(rows, { onConflict: 'id' });
  if (error) throw new Error(error.message);
}

export async function deleteCloudStudent(studentId: string): Promise<void> {
  const sb = requireSupabase();
  const { error } = await sb.from('students').delete().eq('id', studentId);
  if (error) throw new Error(error.message);
}

export async function replaceCloudBatchStudents(
  batchId: string,
  students: Student[],
): Promise<void> {
  const sb = requireSupabase();
  const { error: delErr } = await sb
    .from('students')
    .delete()
    .eq('batch_id', batchId);
  if (delErr) throw new Error(delErr.message);

  if (students.length > 0) {
    await bulkInsertCloudStudents(batchId, students);
  }
}

// =============================================================================
// SAFE LOCALSTORAGE -> SUPABASE MIGRATION EXECUTION
// =============================================================================
export async function executeLocalToCloudMigration(
  plan: MigrationPlan,
  options: {
    overwriteExisting: boolean;
    createdBy: string;
    assignTrainerIds?: string[];
  },
): Promise<MigrationResult> {
  const sb = requireSupabase();
  const result: MigrationResult = {
    batchesCreated: 0,
    batchesUpdated: 0,
    batchesSkipped: 0,
    studentsCreated: 0,
    studentsUpdated: 0,
    studentsSkipped: 0,
    errors: [],
    completedAt: new Date().toISOString(),
  };

  // 1. Insert brand new batches
  for (const batch of plan.newBatches) {
    try {
      await createCloudBatch(
        batch,
        options.createdBy,
        options.assignTrainerIds ?? [],
        batch.id,
      );
      result.batchesCreated += 1;
    } catch (err) {
      result.errors.push(
        `Batch ${batch.config.noBatch}: ${err instanceof Error ? err.message : 'Gagal dicipta'}`,
      );
    }
  }

  // 2. Existing batches: skip unless user explicitly confirmed overwrite
  for (const item of plan.existingBatches) {
    if (!options.overwriteExisting) {
      result.batchesSkipped += 1;
      continue;
    }
    try {
      await updateCloudBatchConfig(item.cloudBatchId, item.localBatch.config);
      result.batchesUpdated += 1;
    } catch (err) {
      result.errors.push(
        `Kemaskini Batch ${item.localBatch.config.noBatch}: ${err instanceof Error ? err.message : 'Gagal dikemas kini'}`,
      );
    }
  }

  // 3. Insert new students
  for (const item of plan.newStudents) {
    try {
      await upsertCloudStudent(item.batchId, item.student, item.student.id);
      result.studentsCreated += 1;
    } catch (err) {
      result.errors.push(
        `Pelajar ${item.student.nama}: ${err instanceof Error ? err.message : 'Gagal dipindahkan'}`,
      );
    }
  }

  // 4. Existing students: skip unless explicitly confirmed overwrite
  for (const item of plan.existingStudents) {
    if (!options.overwriteExisting) {
      result.studentsSkipped += 1;
      continue;
    }
    try {
      const { error } = await sb
        .from('students')
        .update({
          nama: item.localStudent.nama,
          no_kp: item.localStudent.noKP,
          cu_marks: item.localStudent.cuMarks,
          core_abilities: item.localStudent.coreAbilities,
          latihan_industri: item.localStudent.latihanIndustri,
        })
        .eq('id', item.cloudStudentId);
      if (error) throw new Error(error.message);
      result.studentsUpdated += 1;
    } catch (err) {
      result.errors.push(
        `Kemaskini Pelajar ${item.localStudent.nama}: ${err instanceof Error ? err.message : 'Gagal dikemas kini'}`,
      );
    }
  }

  result.completedAt = new Date().toISOString();
  return result;
}

// =============================================================================
// SERVER-PROTECTED ADMIN USER MANAGEMENT API (/api/admin/users)
// Uses Bearer JWT of logged-in Owner/Admin; service_role never touches browser.
// =============================================================================
async function getAccessToken(): Promise<string> {
  const sb = requireSupabase();
  const { data } = await sb.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    throw new Error('Sesi pengguna tamat. Sila log masuk semula.');
  }
  return token;
}

export async function checkAdminApiStatus(): Promise<{
  adminApiConfigured: boolean;
}> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return { adminApiConfigured: false };
    const data = (await res.json()) as { adminApiConfigured?: boolean };
    return { adminApiConfigured: Boolean(data.adminApiConfigured) };
  } catch {
    return { adminApiConfigured: false };
  }
}

export async function createManagedUser(payload: {
  full_name: string;
  email: string;
  password: string;
  role: Extract<UserRole, 'admin' | 'trainer'>;
}): Promise<UserProfile> {
  const token = await getAccessToken();
  const res = await fetch('/api/admin/users', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as {
    user?: UserProfile;
    error?: string;
  };
  if (!res.ok || !data.user) {
    throw new Error(data.error || 'Gagal mencipta akaun pengguna baharu.');
  }
  return data.user;
}

export async function updateManagedUser(
  userId: string,
  payload: {
    full_name?: string;
    role?: UserRole;
    is_active?: boolean;
    password?: string;
  },
): Promise<UserProfile> {
  const token = await getAccessToken();
  const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as {
    user?: UserProfile;
    error?: string;
  };
  if (!res.ok || !data.user) {
    throw new Error(data.error || 'Gagal mengemas kini akaun pengguna.');
  }
  return data.user;
}
