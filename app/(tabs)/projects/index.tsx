import React, { useState, useCallback } from 'react';
import {
  ScrollView, View, Text, TouchableOpacity, StyleSheet, Alert, Modal, TextInput,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Colors } from '../../../constants/colors';
import { HeaderBar } from '../../../components/layout/HeaderBar';
import { Button } from '../../../components/ui/Button';
import { ProjectCard } from '../../../components/ui/ProjectCard';
import { useDatabase } from '../../../hooks/useDatabase';
import { getAllProjects, deleteProject, updateProject } from '../../../lib/db/projects';
import type { Project } from '../../../types/project';

type MenuStage = 'main' | 'rename' | 'color';

export default function ProjectsScreen() {
  const router = useRouter();
  const { db, isReady } = useDatabase();
  const [projects, setProjects] = useState<Project[]>([]);
  const [menuProject, setMenuProject] = useState<Project | null>(null);
  const [menuStage, setMenuStage] = useState<MenuStage>('main');
  const [renameText, setRenameText] = useState('');
  const [selectedColor, setSelectedColor] = useState('');

  const load = useCallback(async () => {
    if (!isReady) return;
    try {
      const list = await getAllProjects(db);
      setProjects(list);
    } catch {}
  }, [db, isReady]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const openMenu = (project: Project) => {
    setMenuProject(project);
    setMenuStage('main');
    setRenameText(project.name);
    setSelectedColor(project.color);
  };

  const closeMenu = () => setMenuProject(null);

  const handleDelete = (project: Project) => {
    closeMenu();
    Alert.alert('Delete Project', `Delete "${project.name}" and all saved results?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          await deleteProject(db, project.id);
          load();
        },
      },
    ]);
  };

  const handleRename = async () => {
    if (!menuProject || !renameText.trim()) return;
    await updateProject(db, menuProject.id, { name: renameText.trim() });
    closeMenu();
    load();
  };

  const handleColorSave = async () => {
    if (!menuProject) return;
    await updateProject(db, menuProject.id, { color: selectedColor });
    closeMenu();
    load();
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
          <View style={styles.grid}>
            {projects.map((p) => (
              <ProjectCard
                key={p.id}
                project={p}
                onPress={() => router.push(`/(tabs)/projects/${p.id}` as any)}
                onMenu={() => openMenu(p)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={!!menuProject}
        transparent
        animationType="slide"
        onRequestClose={closeMenu}
      >
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={closeMenu} />
        <View style={styles.sheet}>
          {menuStage === 'main' && menuProject && (
            <>
              <Text style={styles.sheetTitle}>{menuProject.name}</Text>
              <TouchableOpacity
                style={styles.sheetBtn}
                onPress={() => {
                  closeMenu();
                  router.push(`/(tabs)/projects/draw?id=${menuProject.id}` as any);
                }}
              >
                <Text style={styles.sheetBtnText}>Open Sketch</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.sheetBtn} onPress={() => setMenuStage('rename')}>
                <Text style={styles.sheetBtnText}>Rename</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.sheetBtn} onPress={() => setMenuStage('color')}>
                <Text style={styles.sheetBtnText}>Change Color</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.sheetBtn, styles.sheetBtnDestructive]} onPress={() => handleDelete(menuProject)}>
                <Text style={[styles.sheetBtnText, styles.sheetBtnTextDestructive]}>Delete</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.sheetCancel} onPress={closeMenu}>
                <Text style={styles.sheetCancelText}>Cancel</Text>
              </TouchableOpacity>
            </>
          )}

          {menuStage === 'rename' && (
            <>
              <Text style={styles.sheetTitle}>Rename Project</Text>
              <TextInput
                style={styles.input}
                value={renameText}
                onChangeText={setRenameText}
                autoFocus
                selectTextOnFocus
                returnKeyType="done"
                onSubmitEditing={handleRename}
              />
              <View style={styles.sheetRow}>
                <TouchableOpacity style={styles.sheetRowBtn} onPress={() => setMenuStage('main')}>
                  <Text style={styles.sheetRowBtnText}>Back</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.sheetRowBtn, styles.sheetRowBtnPrimary]} onPress={handleRename}>
                  <Text style={[styles.sheetRowBtnText, styles.sheetRowBtnPrimaryText]}>Save</Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          {menuStage === 'color' && (
            <>
              <Text style={styles.sheetTitle}>Change Color</Text>
              <View style={styles.colorGrid}>
                {Colors.projectColors.map((c) => (
                  <TouchableOpacity
                    key={c}
                    style={[styles.colorSwatch, { backgroundColor: c }, selectedColor === c && styles.colorSwatchSelected]}
                    onPress={() => setSelectedColor(c)}
                  />
                ))}
              </View>
              <View style={styles.sheetRow}>
                <TouchableOpacity style={styles.sheetRowBtn} onPress={() => setMenuStage('main')}>
                  <Text style={styles.sheetRowBtnText}>Back</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.sheetRowBtn, styles.sheetRowBtnPrimary]} onPress={handleColorSave}>
                  <Text style={[styles.sheetRowBtnText, styles.sheetRowBtnPrimaryText]}>Save</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </Modal>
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },

  // Modal / sheet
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
  sheetBtn: {
    paddingVertical: 14, borderRadius: 10,
    backgroundColor: Colors.background,
    marginBottom: 10, alignItems: 'center',
  },
  sheetBtnText: { color: Colors.text, fontSize: 16, fontWeight: '600' },
  sheetBtnDestructive: { backgroundColor: '#3a1a1a' },
  sheetBtnTextDestructive: { color: '#ff5555' },
  sheetCancel: {
    paddingVertical: 14, alignItems: 'center', marginTop: 4,
  },
  sheetCancelText: { color: Colors.textSecondary, fontSize: 15 },

  // Rename
  input: {
    backgroundColor: Colors.background, color: Colors.text,
    borderRadius: 10, padding: 14, fontSize: 16,
    borderWidth: 1, borderColor: Colors.border,
    marginBottom: 20,
  },
  sheetRow: { flexDirection: 'row', gap: 12 },
  sheetRowBtn: {
    flex: 1, paddingVertical: 14, borderRadius: 10,
    backgroundColor: Colors.background, alignItems: 'center',
  },
  sheetRowBtnText: { color: Colors.text, fontSize: 15, fontWeight: '600' },
  sheetRowBtnPrimary: { backgroundColor: Colors.primary },
  sheetRowBtnPrimaryText: { color: '#fff' },

  // Color picker
  colorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24, justifyContent: 'center' },
  colorSwatch: { width: 40, height: 40, borderRadius: 20 },
  colorSwatchSelected: { borderWidth: 3, borderColor: '#fff' },
});
