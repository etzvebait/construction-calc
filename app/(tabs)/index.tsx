import React, { useCallback, useState } from 'react';
import {
  ScrollView, View, Text, TouchableOpacity, StyleSheet, Alert,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Colors } from '../../constants/colors';
import { Card } from '../../components/ui/Card';
import { useUnits } from '../../hooks/useUnits';
import { useDatabase } from '../../hooks/useDatabase';
import { useShortcutsStore } from '../../store/useShortcutsStore';
import { getAllProjects, deleteProject } from '../../lib/db/projects';
import type { Project } from '../../types/project';

const MAX_HOME_PROJECTS = 5;

export default function HomeScreen() {
  const router = useRouter();
  const { system } = useUnits();
  const { db, isReady } = useDatabase();
  const { shortcuts, removeShortcut } = useShortcutsStore();
  const [projects, setProjects] = useState<Project[]>([]);

  const loadProjects = useCallback(async () => {
    if (!db || !isReady) return;
    try { setProjects(await getAllProjects(db)); } catch {}
  }, [db, isReady]);

  useFocusEffect(useCallback(() => { loadProjects(); }, [loadProjects]));

  const displayed = projects.slice(0, MAX_HOME_PROJECTS);
  const hasMore   = projects.length > MAX_HOME_PROJECTS;

  function handleDelete(p: Project) {
    Alert.alert('Delete Project', `Delete "${p.name}" and all saved results?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => { if (db) { await deleteProject(db, p.id); loadProjects(); } },
      },
    ]);
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* ── Header ── */}
      <View style={styles.header}>
        <View>
          <Text style={styles.appName}>Construction Calc</Text>
          <Text style={styles.subtitle}>
            {system === 'imperial' ? 'Imperial  ·  ft / in' : 'Metric  ·  m / cm'}
          </Text>
        </View>
      </View>

      {/* ── Projects ── */}
      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>PROJECTS</Text>
        {projects.length > 0 && (
          <TouchableOpacity onPress={() => router.push('/(tabs)/projects/index')}>
            <Text style={styles.seeAll}>
              {hasMore ? `See all ${projects.length} →` : 'Manage →'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {projects.length === 0 ? (
        /* Empty state — just a clean add button, no "first project" copy */
        <TouchableOpacity
          style={styles.addProjectEmpty}
          onPress={() => router.push('/(tabs)/projects/new')}
          activeOpacity={0.8}
        >
          <Text style={styles.addProjectEmptyIcon}>＋</Text>
          <Text style={styles.addProjectEmptyText}>Add Project</Text>
        </TouchableOpacity>
      ) : (
        <Card style={styles.projectCard}>
          {displayed.map((p, i) => (
            <View
              key={p.id}
              style={[styles.projectRow, i < displayed.length - 1 && styles.projectRowBorder]}
            >
              <View style={[styles.colorDot, { backgroundColor: p.color }]} />
              <TouchableOpacity
                style={styles.projectInfo}
                onPress={() => router.push(`/(tabs)/projects/${p.id}` as any)}
                activeOpacity={0.7}
              >
                <Text style={styles.projectName} numberOfLines={1}>{p.name}</Text>
                <Text style={styles.projectDate}>
                  {new Date(p.updatedAt).toLocaleDateString()}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(p)}>
                <Text style={styles.deleteBtnText}>×</Text>
              </TouchableOpacity>
            </View>
          ))}

          {/* Always-visible add row at the bottom of the list */}
          <TouchableOpacity
            style={styles.addProjectRow}
            onPress={() => router.push('/(tabs)/projects/new')}
            activeOpacity={0.7}
          >
            <Text style={styles.addProjectRowText}>＋  Add Project</Text>
          </TouchableOpacity>
        </Card>
      )}

      {/* ── Shortcuts ── */}
      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>SHORTCUTS</Text>
        {shortcuts.length > 0 && (
          <Text style={styles.shortcutsHint}>Tap ⊕ on any screen to pin</Text>
        )}
      </View>

      {shortcuts.length === 0 ? (
        <View style={styles.shortcutsEmpty}>
          <Text style={styles.shortcutsEmptyIcon}>⊕</Text>
          <Text style={styles.shortcutsEmptyText}>
            Tap ⊕ in the header of any calculator to pin it here for quick access
          </Text>
        </View>
      ) : (
        <View style={styles.shortcutsGrid}>
          {shortcuts.map(s => (
            <View key={s.id} style={styles.shortcutWrap}>
              <TouchableOpacity
                style={styles.shortcutCard}
                onPress={() => router.push(s.route as any)}
                activeOpacity={0.75}
              >
                <Text style={styles.shortcutIcon}>{s.icon}</Text>
                <Text style={styles.shortcutLabel} numberOfLines={2}>{s.label}</Text>
              </TouchableOpacity>
              {/* Remove shortcut */}
              <TouchableOpacity
                style={styles.shortcutRemove}
                onPress={() => removeShortcut(s.id)}
              >
                <Text style={styles.shortcutRemoveText}>×</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 40 },

  // ── header ──
  header: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-start', marginBottom: 28, paddingTop: 8,
  },
  appName: { color: Colors.text, fontSize: 26, fontWeight: '800' },
  subtitle: { color: Colors.textSecondary, fontSize: 13, marginTop: 2 },

  // ── section labels ──
  sectionRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 10, marginTop: 4,
  },
  sectionTitle: {
    color: Colors.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 1.5,
  },
  seeAll: { color: Colors.primary, fontSize: 12, fontWeight: '600' },

  // ── projects empty ──
  addProjectEmpty: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.surface, borderRadius: 12,
    borderWidth: 1, borderColor: Colors.border, borderStyle: 'dashed',
    paddingVertical: 22, marginBottom: 24, gap: 8,
  },
  addProjectEmptyIcon: { color: Colors.primary, fontSize: 22, fontWeight: '300' },
  addProjectEmptyText: { color: Colors.primary, fontSize: 16, fontWeight: '600' },

  // ── projects list ──
  projectCard: { marginBottom: 8 },
  projectRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4,
  },
  projectRowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.border },
  colorDot: { width: 10, height: 10, borderRadius: 5, marginRight: 10 },
  projectInfo: { flex: 1 },
  projectName: { color: Colors.text, fontSize: 15, fontWeight: '600' },
  projectDate: { color: Colors.textMuted, fontSize: 11, marginTop: 2 },
  deleteBtn: { padding: 6, marginLeft: 4 },
  deleteBtnText: { color: Colors.textMuted, fontSize: 20, lineHeight: 22, fontWeight: '300' },
  addProjectRow: {
    paddingTop: 12, paddingBottom: 2, alignItems: 'center',
    borderTopWidth: 1, borderTopColor: Colors.border, marginTop: 4,
  },
  addProjectRowText: { color: Colors.primary, fontSize: 14, fontWeight: '600' },

  // ── shortcuts empty ──
  shortcutsEmpty: {
    alignItems: 'center', paddingVertical: 32,
    backgroundColor: Colors.surface, borderRadius: 12,
    borderWidth: 1, borderColor: Colors.border,
  },
  shortcutsEmptyIcon: { fontSize: 28, marginBottom: 10, color: Colors.textMuted },
  shortcutsEmptyText: {
    color: Colors.textSecondary, fontSize: 13, textAlign: 'center',
    paddingHorizontal: 32, lineHeight: 20,
  },

  // ── shortcuts grid ──
  shortcutsHint: { color: Colors.textMuted, fontSize: 11 },
  shortcutsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  shortcutWrap: { position: 'relative' },
  shortcutCard: {
    backgroundColor: Colors.surface, borderRadius: 10,
    // Fixed size so all cards are identical regardless of label length
    width: 90, height: 80,
    paddingHorizontal: 6, paddingTop: 10, paddingBottom: 6,
    alignItems: 'center', justifyContent: 'flex-start',
    borderWidth: 1, borderColor: Colors.border,
  },
  shortcutIcon: { fontSize: 22, lineHeight: 26 },
  shortcutLabel: {
    color: Colors.text, fontSize: 10, fontWeight: '600',
    textAlign: 'center', marginTop: 5, lineHeight: 13,
  },
  shortcutRemove: {
    position: 'absolute', top: -6, right: -6,
    width: 18, height: 18, borderRadius: 9,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1, borderColor: Colors.border,
    alignItems: 'center', justifyContent: 'center',
    zIndex: 1,
  },
  shortcutRemoveText: { color: Colors.textSecondary, fontSize: 12, lineHeight: 14, fontWeight: '800' },
});
