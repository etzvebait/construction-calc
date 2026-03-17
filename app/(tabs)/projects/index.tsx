import React, { useState, useCallback } from 'react';
import {
  ScrollView, View, Text, TouchableOpacity, StyleSheet, Alert,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Colors } from '../../../constants/colors';
import { HeaderBar } from '../../../components/layout/HeaderBar';
import { Button } from '../../../components/ui/Button';
import { useDatabase } from '../../../hooks/useDatabase';
import { getAllProjects, deleteProject } from '../../../lib/db/projects';
import type { Project } from '../../../types/project';

export default function ProjectsScreen() {
  const router = useRouter();
  const { db, isReady } = useDatabase();
  const [projects, setProjects] = useState<Project[]>([]);

  const load = useCallback(async () => {
    if (!db || !isReady) return;
    try {
      const list = await getAllProjects(db);
      setProjects(list);
    } catch {}
  }, [db, isReady]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleDelete = (project: Project) => {
    Alert.alert('Delete Project', `Delete "${project.name}" and all saved results?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          if (!db) return;
          await deleteProject(db, project.id);
          load();
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <HeaderBar
        title="Projects"
        right={
          <TouchableOpacity onPress={() => router.push('/(tabs)/projects/new')}>
            <Text style={styles.addBtn}>+ New</Text>
          </TouchableOpacity>
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        {projects.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>📁</Text>
            <Text style={styles.emptyText}>No projects yet</Text>
            <Text style={styles.emptySubtext}>
              Create a project to save calculation results
            </Text>
            <Button
              title="Add Project"
              onPress={() => router.push('/(tabs)/projects/new')}
              style={{ marginTop: 16 }}
            />
          </View>
        ) : (
          projects.map((p) => (
            <TouchableOpacity
              key={p.id}
              style={[styles.card, { borderLeftColor: p.color }]}
              onPress={() => router.push(`/(tabs)/projects/${p.id}` as any)}
              onLongPress={() => handleDelete(p)}
              activeOpacity={0.8}
            >
              <View style={[styles.colorDot, { backgroundColor: p.color }]} />
              <View style={styles.cardText}>
                <Text style={styles.cardTitle}>{p.name}</Text>
                {p.description ? (
                  <Text style={styles.cardDesc} numberOfLines={1}>{p.description}</Text>
                ) : null}
                <Text style={styles.cardDate}>
                  {new Date(p.updatedAt).toLocaleDateString()}
                </Text>
              </View>
              <Text style={styles.arrow}>›</Text>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 32 },
  addBtn: { color: Colors.primary, fontWeight: '700', fontSize: 14 },
  empty: { alignItems: 'center', paddingVertical: 60 },
  emptyIcon: { fontSize: 48, marginBottom: 16 },
  emptyText: { color: Colors.text, fontSize: 18, fontWeight: '700' },
  emptySubtext: { color: Colors.textSecondary, fontSize: 14, marginTop: 8, textAlign: 'center' },
  card: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.surface, borderRadius: 12,
    padding: 16, marginBottom: 10,
    borderWidth: 1, borderColor: Colors.border,
    borderLeftWidth: 4,
  },
  colorDot: { width: 10, height: 10, borderRadius: 5, marginRight: 12 },
  cardText: { flex: 1 },
  cardTitle: { color: Colors.text, fontSize: 16, fontWeight: '700' },
  cardDesc: { color: Colors.textSecondary, fontSize: 13, marginTop: 2 },
  cardDate: { color: Colors.textMuted, fontSize: 11, marginTop: 4 },
  arrow: { color: Colors.textMuted, fontSize: 24, fontWeight: '300' },
});
