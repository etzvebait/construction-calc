export const CREATE_PROJECTS_TABLE = `
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  color TEXT DEFAULT '#4f8ef7',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);`;

export const CREATE_SAVED_RESULTS_TABLE = `
CREATE TABLE IF NOT EXISTS saved_results (
  id TEXT PRIMARY KEY NOT NULL,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  calculator_type TEXT NOT NULL,
  label TEXT NOT NULL,
  inputs_json TEXT NOT NULL,
  outputs_json TEXT NOT NULL,
  unit_system TEXT NOT NULL DEFAULT 'imperial',
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL
);`;

export const CREATE_RESULTS_INDEX = `
CREATE INDEX IF NOT EXISTS idx_results_project ON saved_results(project_id);`;

export const MIGRATIONS = [
  CREATE_PROJECTS_TABLE,
  CREATE_SAVED_RESULTS_TABLE,
  CREATE_RESULTS_INDEX,
];
