import React, { useCallback, useState } from 'react';
import {
  ScrollView, View, Text, TouchableOpacity, StyleSheet, Alert,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Colors } from '../../constants/colors';
import { ProjectCard } from '../../components/ui/ProjectCard';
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
    if (!isReady) return;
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

      <View style={styles.projectGrid}>
        {displayed.map((p) => (
          <ProjectCard
            key={p.id}
            project={p}
            onPress={() => router.push(`/(tabs)/projects/${p.id}` as any)}
            onDelete={() => handleDelete(p)}
          />
        ))}
        {/* Add Project card */}
        <TouchableOpacity
          style={styles.addCard}
          onPress={() => router.push('/(tabs)/projects/new')}
          activeOpacity={0.8}
        >
          <Text style={styles.addCardIcon}>＋</Text>
          <Text style={styles.addCardText}>Add Project</Text>
        </TouchableOpacity>
      </View>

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

  // ── projects grid ──
  projectGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 24,
  },
  addCard: {
    width: 95,
    height: 95,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addCardIcon: { color: Colors.primary, fontSize: 20, fontWeight: '300' },
  addCardText: { color: Colors.primary, fontSize: 11, fontWeight: '600' },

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
