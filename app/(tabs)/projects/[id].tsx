import React, { useState, useCallback } from 'react';
import {
  ScrollView, View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, Modal,
} from 'react-native';
import { useLocalSearchParams, useFocusEffect, useRouter } from 'expo-router';
import { Colors } from '../../../constants/colors';
import { HeaderBar } from '../../../components/layout/HeaderBar';
import { Card } from '../../../components/ui/Card';
import { ResultRow } from '../../../components/ui/ResultRow';
import { useDatabase } from '../../../hooks/useDatabase';
import { getProject, getResultsForProject, deleteResult, updateProject } from '../../../lib/db/projects';
import { PROJECT_TYPES, getProjectType } from '../../../constants/projectTypes';
import type { Project, SavedResult } from '../../../types/project';

export default function ProjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { db, isReady } = useDatabase();
  const [project, setProject] = useState<Project | null>(null);
  const [results, setResults] = useState<SavedResult[]>([]);

  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editColor, setEditColor] = useState('');
  const [editType, setEditType] = useState('');
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showTypePicker, setShowTypePicker] = useState(false);

  const load = useCallback(async () => {
    if (!isReady || !id) return;
    try {
      const [proj, res] = await Promise.all([
        getProject(db, id),
        getResultsForProject(db, id),
      ]);
      setProject(proj);
      setResults(res);
      if (proj) {
        setEditName(proj.name);
        setEditDesc(proj.description);
        setEditColor(proj.color);
        setEditType(proj.projectType);
      }
    } catch {}
  }, [db, isReady, id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const saveField = async (updates: Partial<Pick<Project, 'name' | 'description' | 'color' | 'projectType'>>) => {
    if (!id) return;
    await updateProject(db, id, updates);
    // Update local project state to reflect changes immediately
    setProject(prev => prev ? { ...prev, ...updates } : prev);
  };

  const handleDeleteResult = (r: SavedResult) => {
    Alert.alert('Delete Result', `Delete "${r.label}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          await deleteResult(db, r.id);
          load();
        },
      },
    ]);
  };

  const typeInfo = getProjectType(editType);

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
          <View style={[styles.projectBanner, { borderLeftColor: editColor }]}>
            <View style={styles.bannerTop}>
              <TouchableOpacity onPress={() => setShowColorPicker(true)}>
                <View style={[styles.colorDot, { backgroundColor: editColor }]} />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <TextInput
                  style={styles.nameInput}
                  value={editName}
                  onChangeText={setEditName}
                  onEndEditing={() => {
                    const trimmed = editName.trim();
                    if (trimmed && trimmed !== project.name) {
                      saveField({ name: trimmed });
                    } else {
                      setEditName(project.name);
                    }
                  }}
                  returnKeyType="done"
                  placeholder="Project name"
                  placeholderTextColor={Colors.textMuted}
                />
                <TextInput
                  style={styles.descInput}
                  value={editDesc}
                  onChangeText={setEditDesc}
                  onEndEditing={() => {
                    if (editDesc !== project.description) {
                      saveField({ description: editDesc });
                    }
                  }}
                  multiline
                  placeholder="Add description..."
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
            </View>
            <View style={styles.bannerBottom}>
              <TouchableOpacity
                style={styles.typeChip}
                onPress={() => setShowTypePicker(true)}
              >
                <Text style={styles.typeChipIcon}>{typeInfo.icon}</Text>
                <Text style={styles.typeChipLabel}>{typeInfo.label} ▾</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.sketchBtn}
                onPress={() => router.push(`/(tabs)/projects/draw?id=${id}`)}
              >
                <Text style={styles.sketchBtnTxt}>✏️ Sketch</Text>
              </TouchableOpacity>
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

      {/* Color Picker Modal */}
      <Modal visible={showColorPicker} transparent animationType="slide" onRequestClose={() => setShowColorPicker(false)}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={() => setShowColorPicker(false)} />
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>Change Color</Text>
          <View style={styles.colorGrid}>
            {Colors.projectColors.map((c) => (
              <TouchableOpacity
                key={c}
                style={[styles.colorSwatch, { backgroundColor: c }, editColor === c && styles.colorSwatchSelected]}
                onPress={() => {
                  setEditColor(c);
                  saveField({ color: c });
                  setShowColorPicker(false);
                }}
              />
            ))}
          </View>
          <TouchableOpacity style={styles.sheetCancel} onPress={() => setShowColorPicker(false)}>
            <Text style={styles.sheetCancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* Type Picker Modal */}
      <Modal visible={showTypePicker} transparent animationType="slide" onRequestClose={() => setShowTypePicker(false)}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={() => setShowTypePicker(false)} />
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>Change Project Type</Text>
          <View style={styles.typeGrid}>
            {PROJECT_TYPES.map((t) => (
              <TouchableOpacity
                key={t.key}
                style={[styles.typeBtn, editType === t.key && styles.typeBtnOn]}
                onPress={() => {
                  setEditType(t.key);
                  saveField({ projectType: t.key });
                  setShowTypePicker(false);
                }}
              >
                <Text style={styles.typeIcon}>{t.icon}</Text>
                <Text style={[styles.typeLabel, editType === t.key && styles.typeLabelOn]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={styles.sheetCancel} onPress={() => setShowTypePicker(false)}>
            <Text style={styles.sheetCancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 32 },
  projectBanner: {
    backgroundColor: Colors.surface, borderRadius: 10,
    padding: 14, marginBottom: 16,
    borderWidth: 1, borderColor: Colors.border, borderLeftWidth: 4,
  },
  bannerTop: {
    flexDirection: 'row', alignItems: 'flex-start',
  },
  bannerBottom: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginTop: 10,
  },
  colorDot: { width: 20, height: 20, borderRadius: 10, marginRight: 12, marginTop: 4 },
  nameInput: {
    color: Colors.text, fontSize: 18, fontWeight: '700',
    padding: 0, margin: 0,
  },
  descInput: {
    color: Colors.textSecondary, fontSize: 13, marginTop: 4,
    padding: 0, margin: 0, minHeight: 20,
  },
  typeChip: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.background, borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 6,
    borderWidth: 1, borderColor: Colors.border,
  },
  typeChipIcon: { fontSize: 16, marginRight: 6 },
  typeChipLabel: { color: Colors.text, fontSize: 13, fontWeight: '600' },
  sketchBtn: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8,
    backgroundColor: Colors.surfaceElevated, borderWidth: 1, borderColor: Colors.primary,
  },
  sketchBtnTxt: { color: Colors.primary, fontSize: 13, fontWeight: '700' },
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

  // Modals
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
    padding: 24, paddingBottom: 40,
  },
  sheetTitle: {
    color: Colors.text, fontSize: 17, fontWeight: '700',
    marginBottom: 20, textAlign: 'center',
  },
  sheetCancel: { paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  sheetCancelText: { color: Colors.textSecondary, fontSize: 15 },

  // Color picker
  colorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24, justifyContent: 'center' },
  colorSwatch: { width: 40, height: 40, borderRadius: 20 },
  colorSwatchSelected: { borderWidth: 3, borderColor: '#fff' },

  // Type picker
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 24, justifyContent: 'center' },
  typeBtn: {
    alignItems: 'center', justifyContent: 'center',
    width: 80, height: 70, borderRadius: 12,
    backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border,
  },
  typeBtnOn: { borderColor: Colors.primary, borderWidth: 2, backgroundColor: Colors.surfaceElevated },
  typeIcon: { fontSize: 24, marginBottom: 4 },
  typeLabel: { color: Colors.textSecondary, fontSize: 11, fontWeight: '600' },
  typeLabelOn: { color: Colors.primary },
});
