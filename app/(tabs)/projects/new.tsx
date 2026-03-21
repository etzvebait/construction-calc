import React, { useState } from 'react';
import {
  ScrollView, View, Text, TextInput, TouchableOpacity, StyleSheet, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Colors } from '../../../constants/colors';
import { HeaderBar } from '../../../components/layout/HeaderBar';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { useDatabase } from '../../../hooks/useDatabase';
import { createProject } from '../../../lib/db/projects';
import { PROJECT_TYPES } from '../../../constants/projectTypes';

const COLOR_OPTIONS = Colors.projectColors;

export default function NewProjectScreen() {
  const router = useRouter();
  const { db, isReady } = useDatabase();
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(COLOR_OPTIONS[0]);
  const [projectType, setProjectType] = useState('house');
  const [saving, setSaving] = useState(false);

  const handleNext = () => {
    if (!name.trim()) {
      Alert.alert('Name Required', 'Please enter a project name.');
      return;
    }
    setStep(2);
  };

  const handleCreate = async () => {
    if (!name.trim()) {
      Alert.alert('Name Required', 'Please enter a project name.');
      return;
    }
    // Bug fix: on web, db is null but isWeb handles it internally in createProject
    if (!isReady) return;
    setSaving(true);
    try {
      const project = await createProject(db, {
        name: name.trim(),
        description: '',
        color,
        projectType,
      });
      router.replace(`/(tabs)/projects/draw?id=${project.id}`);
    } catch (e) {
      Alert.alert('Error', 'Failed to create project.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <HeaderBar title={step === 1 ? 'New Project' : 'Project Type'} showBack />
      <ScrollView contentContainerStyle={styles.content}>

        {step === 1 ? (
          <Card style={styles.card}>
            <Text style={styles.label}>PROJECT NAME</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Smith Residence"
              placeholderTextColor={Colors.textMuted}
              autoFocus
              returnKeyType="next"
              onSubmitEditing={handleNext}
            />

            <Text style={styles.label}>COLOR</Text>
            <View style={styles.colorRow}>
              {COLOR_OPTIONS.map((c) => (
                <TouchableOpacity
                  key={c}
                  style={[styles.colorSwatch, { backgroundColor: c }, c === color && styles.colorSelected]}
                  onPress={() => setColor(c)}
                />
              ))}
            </View>

            <Button title="Next →" onPress={handleNext} size="lg" style={styles.actionBtn} />
          </Card>
        ) : (
          <Card style={styles.card}>
            <Text style={styles.label}>PROJECT TYPE</Text>
            <View style={styles.typeGrid}>
              {PROJECT_TYPES.map((t) => (
                <TouchableOpacity
                  key={t.key}
                  style={[styles.typeBtn, projectType === t.key && styles.typeBtnOn]}
                  onPress={() => setProjectType(t.key)}
                >
                  <Text style={styles.typeIcon}>{t.icon}</Text>
                  <Text style={[styles.typeLabel, projectType === t.key && styles.typeLabelOn]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.stepBtns}>
              <Button
                title="← Back"
                onPress={() => setStep(1)}
                size="lg"
                variant="secondary"
                style={styles.backBtn}
              />
              <Button
                title="Create Project"
                onPress={handleCreate}
                loading={saving}
                size="lg"
                style={styles.createBtn}
              />
            </View>
          </Card>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 32 },
  card: { marginBottom: 16 },
  label: {
    color: Colors.textMuted, fontSize: 11, fontWeight: '700',
    letterSpacing: 1.2, marginBottom: 8, marginTop: 12,
  },
  input: {
    backgroundColor: Colors.background,
    borderRadius: 8, borderWidth: 1, borderColor: Colors.border,
    color: Colors.text, fontSize: 16, paddingHorizontal: 14, paddingVertical: 12,
  },
  colorRow: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  colorSwatch: { width: 36, height: 36, borderRadius: 18 },
  colorSelected: { borderWidth: 3, borderColor: Colors.text },
  actionBtn: { marginTop: 20 },
  typeGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 8,
  },
  typeBtn: {
    width: '28%', aspectRatio: 1, borderRadius: 12,
    backgroundColor: Colors.background, borderWidth: 1.5, borderColor: Colors.border,
    alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  typeBtnOn: { borderColor: Colors.primary, backgroundColor: Colors.surfaceElevated },
  typeIcon: { fontSize: 28 },
  typeLabel: { color: Colors.textSecondary, fontSize: 12, fontWeight: '600' },
  typeLabelOn: { color: Colors.primary },
  stepBtns: { flexDirection: 'row', gap: 12, marginTop: 20 },
  backBtn: { flex: 1 },
  createBtn: { flex: 2 },
});
