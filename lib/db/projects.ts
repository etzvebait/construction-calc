import { Platform } from 'react-native';
import type { Project, SavedResult } from '../../types/project';
import type { CalculatorType } from '../../types/calculators';
import { webDb } from './webStorage';

// Lazy-import SQLite only on native to avoid crashing on web
type SQLiteDB = import('expo-sqlite').SQLiteDatabase;

function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

const isWeb = Platform.OS === 'web';

export async function getAllProjects(db: SQLiteDB | null): Promise<Project[]> {
  if (isWeb) return webDb.getAllProjects().map(rowToProject);
  const rows = await db!.getAllAsync<any>('SELECT * FROM projects ORDER BY updated_at DESC');
  return rows.map(rowToProject);
}

export async function getProject(db: SQLiteDB | null, id: string): Promise<Project | null> {
  if (isWeb) {
    const row = webDb.getProject(id);
    return row ? rowToProject(row) : null;
  }
  const row = await db!.getFirstAsync<any>('SELECT * FROM projects WHERE id = ?', [id]);
  return row ? rowToProject(row) : null;
}

export async function createProject(
  db: SQLiteDB | null,
  data: Pick<Project, 'name' | 'description' | 'color' | 'projectType'>
): Promise<Project> {
  const now = new Date().toISOString();
  const id = uuid();
  const projectType = data.projectType ?? 'house';
  if (isWeb) {
    webDb.createProject({ id, name: data.name, description: data.description, color: data.color, project_type: projectType, created_at: now, updated_at: now });
  } else {
    await db!.runAsync(
      'INSERT INTO projects (id, name, description, color, project_type, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, data.name, data.description, data.color, projectType, now, now]
    );
  }
  return { id, ...data, projectType, createdAt: now, updatedAt: now };
}

export async function updateProject(
  db: SQLiteDB | null,
  id: string,
  data: Partial<Pick<Project, 'name' | 'description' | 'color' | 'projectType'>>
): Promise<void> {
  const now = new Date().toISOString();
  if (isWeb) {
    webDb.updateProject(id, {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.color !== undefined && { color: data.color }),
      ...(data.projectType !== undefined && { project_type: data.projectType }),
      updated_at: now,
    });
    return;
  }
  const sets: string[] = [];
  const values: any[] = [];
  if (data.name !== undefined) { sets.push('name = ?'); values.push(data.name); }
  if (data.description !== undefined) { sets.push('description = ?'); values.push(data.description); }
  if (data.color !== undefined) { sets.push('color = ?'); values.push(data.color); }
  if (data.projectType !== undefined) { sets.push('project_type = ?'); values.push(data.projectType); }
  sets.push('updated_at = ?');
  values.push(now, id);
  await db!.runAsync(`UPDATE projects SET ${sets.join(', ')} WHERE id = ?`, values);
}

export async function deleteProject(db: SQLiteDB | null, id: string): Promise<void> {
  if (isWeb) { webDb.deleteProject(id); return; }
  await db!.runAsync('DELETE FROM projects WHERE id = ?', [id]);
}

export async function getResultsForProject(
  db: SQLiteDB | null,
  projectId: string
): Promise<SavedResult[]> {
  if (isWeb) return webDb.getResultsForProject(projectId).map(rowToResult);
  const rows = await db!.getAllAsync<any>(
    'SELECT * FROM saved_results WHERE project_id = ? ORDER BY created_at DESC',
    [projectId]
  );
  return rows.map(rowToResult);
}

export async function getRecentResults(
  db: SQLiteDB | null,
  limit = 5
): Promise<SavedResult[]> {
  if (isWeb) return webDb.getRecentResults(limit).map(rowToResult);
  const rows = await db!.getAllAsync<any>(
    'SELECT * FROM saved_results ORDER BY created_at DESC LIMIT ?',
    [limit]
  );
  return rows.map(rowToResult);
}

export async function saveResult(
  db: SQLiteDB | null,
  data: Omit<SavedResult, 'id' | 'createdAt'>
): Promise<SavedResult> {
  const now = new Date().toISOString();
  const id = uuid();
  if (isWeb) {
    webDb.saveResult({
      id,
      project_id: data.projectId,
      calculator_type: data.calculatorType,
      label: data.label,
      inputs_json: data.inputsJson,
      outputs_json: data.outputsJson,
      unit_system: data.unitSystem,
      notes: data.notes,
      created_at: now,
    });
    return { id, ...data, createdAt: now };
  }
  await db!.runAsync(
    `INSERT INTO saved_results
     (id, project_id, calculator_type, label, inputs_json, outputs_json, unit_system, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, data.projectId, data.calculatorType, data.label,
     data.inputsJson, data.outputsJson, data.unitSystem, data.notes, now]
  );
  return { id, ...data, createdAt: now };
}

export async function deleteResult(db: SQLiteDB | null, id: string): Promise<void> {
  if (isWeb) { webDb.deleteResult(id); return; }
  await db!.runAsync('DELETE FROM saved_results WHERE id = ?', [id]);
}

export async function getSketch(db: SQLiteDB | null, projectId: string): Promise<string | null> {
  if (isWeb) return webDb.getSketch(projectId);
  const row = await db!.getFirstAsync<any>(
    'SELECT sketch_json FROM projects WHERE id = ?', [projectId]
  );
  return row?.sketch_json ?? null;
}

export async function saveSketch(db: SQLiteDB | null, projectId: string, json: string): Promise<void> {
  if (isWeb) { webDb.saveSketch(projectId, json); return; }
  await db!.runAsync(
    'UPDATE projects SET sketch_json = ?, updated_at = ? WHERE id = ?',
    [json, new Date().toISOString(), projectId]
  );
}

function rowToProject(row: any): Project {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? '',
    color: row.color ?? '#4f8ef7',
    projectType: row.project_type ?? 'house',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToResult(row: any): SavedResult {
  return {
    id: row.id,
    projectId: row.project_id,
    calculatorType: row.calculator_type as CalculatorType,
    label: row.label,
    inputsJson: row.inputs_json,
    outputsJson: row.outputs_json,
    unitSystem: row.unit_system,
    notes: row.notes ?? '',
    createdAt: row.created_at,
  };
}
