import React, { useState, useCallback } from 'react';
import {
  ScrollView, View, Text, TouchableOpacity, StyleSheet, Alert,
} from 'react-native';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { Colors } from '../../../constants/colors';
import { HeaderBar } from '../../../components/layout/HeaderBar';
import { Card } from '../../../components/ui/Card';
import { ResultRow } from '../../../components/ui/ResultRow';
import { useDatabase } from '../../../hooks/useDatabase';
import { getProject, getResultsForProject, deleteResult } from '../../../lib/db/projects';
import type { Project, SavedResult } from '../../../types/project';

export default function ProjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, isReady } = useDatabase();
  const [project, setProject] = useState<Project | null>(null);
  const [results, setResults] = useState<SavedResult[]>([]);

  const load = useCallback(async () => {
    if (!db || !isReady || !id) return;
    try {
      const [proj, res] = await Promise.all([
        getProject(db, id),
        getResultsForProject(db, id),
      ]);
      setProject(proj);
      setResults(res);
    } catch {}
  }, [db, isReady, id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleDeleteResult = (r: SavedResult) => {
    Alert.alert('Delete Result', `Delete "${r.label}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          if (!db) return;
          await deleteResult(db, r.id);
          load();
        },
      },
    ]);
  };

  // Group results by calculator type
  const grouped = results.reduce<Record<string, SavedResult[]>>((acc, r) => {
    const k = r.calculatorType;
    if (!acc[k]) acc[k] = [];
    acc[k].push(r);
    return acc;
  }, {});

  return (
    <View style={styles.container}>
      <HeaderBar
        title={project?.name ?? 'Project'}
        showBack
      />
      <ScrollView contentContainerStyle={styles.content}>
        {project && (
          <View style={[styles.projectBanner, { borderLeftColor: project.color }]}>
            <View style={[styles.colorDot, { backgroundColor: project.color }]} />
            <View>
              <Text style={styles.projectName}>{project.name}</Text>
              {project.description ? (
                <Text style={styles.projectDesc}>{project.description}</Text>
              ) : null}
            </View>
          </View>
        )}

        {results.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>📋</Text>
            <Text style={styles.emptyText}>No saved results yet</Text>
            <Text style={styles.emptySubtext}>
              Run any calculator and tap "Save to Project"
            </Text>
          </View>
        ) : (
          Object.entries(grouped).map(([type, items]) => (
            <View key={type}>
              <Text style={styles.groupHeader}>
                {type.replace(/_/g, ' ').toUpperCase()}
              </Text>
              {items.map((r) => (
                <TouchableOpacity
                  key={r.id}
                  onLongPress={() => handleDeleteResult(r)}
                  activeOpacity={0.85}
                >
                  <Card style={styles.resultCard}>
                    <Text style={styles.resultLabel}>{r.label}</Text>
                    {r.notes ? (
                      <Text style={styles.resultNotes}>{r.notes}</Text>
                    ) : null}
                    <Text style={styles.resultDate}>
                      {new Date(r.createdAt).toLocaleString()} · {r.unitSystem}
                    </Text>
                    {/* Show key outputs */}
                    {(() => {
                      try {
                        const outputs = JSON.parse(r.outputsJson) as Record<string, unknown>;
                        return Object.entries(outputs).slice(0, 3).map(([k, v]) => (
                          <ResultRow key={k} label={k} value={String(v)} />
                        ));
                      } catch {
                        return null;
                      }
                    })()}
                  </Card>
                </TouchableOpacity>
              ))}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 32 },
  projectBanner: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.surface, borderRadius: 10,
    padding: 14, marginBottom: 16,
    borderWidth: 1, borderColor: Colors.border, borderLeftWidth: 4,
  },
  colorDot: { width: 12, height: 12, borderRadius: 6, marginRight: 12 },
  projectName: { color: Colors.text, fontSize: 18, fontWeight: '700' },
  projectDesc: { color: Colors.textSecondary, fontSize: 13, marginTop: 2 },
  empty: { alignItems: 'center', paddingVertical: 60 },
  emptyIcon: { fontSize: 40, marginBottom: 12 },
  emptyText: { color: Colors.text, fontSize: 16, fontWeight: '700' },
  emptySubtext: { color: Colors.textSecondary, fontSize: 13, marginTop: 6, textAlign: 'center' },
  groupHeader: {
    color: Colors.textMuted, fontSize: 11, fontWeight: '700',
    letterSpacing: 1.5, marginBottom: 8, marginTop: 8,
  },
  resultCard: { marginBottom: 10 },
  resultLabel: { color: Colors.text, fontSize: 15, fontWeight: '700', marginBottom: 4 },
  resultNotes: { color: Colors.textSecondary, fontSize: 13, marginBottom: 4 },
  resultDate: { color: Colors.textMuted, fontSize: 11, marginBottom: 8 },
});
