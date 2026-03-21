/**
 * Web fallback for SQLite — stores data in localStorage as JSON.
 * Implements the same async interface used by lib/db/projects.ts
 */

function getStore(key: string): Record<string, any>[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    return JSON.parse(localStorage.getItem(key) ?? '[]');
  } catch {
    return [];
  }
}

function setStore(key: string, data: Record<string, any>[]) {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(key, JSON.stringify(data));
}

export const webDb = {
  // Projects
  getAllProjects(): Record<string, any>[] {
    return getStore('projects').sort(
      (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    );
  },
  getProject(id: string): Record<string, any> | null {
    return getStore('projects').find((p) => p.id === id) ?? null;
  },
  createProject(row: Record<string, any>) {
    const projects = getStore('projects');
    projects.push(row);
    setStore('projects', projects);
  },
  updateProject(id: string, updates: Record<string, any>) {
    const projects = getStore('projects').map((p) =>
      p.id === id ? { ...p, ...updates } : p
    );
    setStore('projects', projects);
  },
  deleteProject(id: string) {
    setStore('projects', getStore('projects').filter((p) => p.id !== id));
    // Cascade: delete saved results
    setStore('saved_results', getStore('saved_results').filter((r) => r.project_id !== id));
  },

  // Results
  getResultsForProject(projectId: string): Record<string, any>[] {
    return getStore('saved_results')
      .filter((r) => r.project_id === projectId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },
  getRecentResults(limit: number): Record<string, any>[] {
    return getStore('saved_results')
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, limit);
  },
  saveResult(row: Record<string, any>) {
    const results = getStore('saved_results');
    results.push(row);
    setStore('saved_results', results);
  },
  deleteResult(id: string) {
    setStore('saved_results', getStore('saved_results').filter((r) => r.id !== id));
  },

  // Sketch
  getSketch(id: string): string | null {
    return getStore('projects').find((p) => p.id === id)?.sketch_json ?? null;
  },
  saveSketch(id: string, json: string) {
    const projects = getStore('projects').map((p) =>
      p.id === id ? { ...p, sketch_json: json } : p
    );
    setStore('projects', projects);
  },
};
