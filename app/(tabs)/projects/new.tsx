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

const COLOR_OPTIONS = Colors.projectColors;

export default function NewProjectScreen() {
  const router = useRouter();
  const { db } = useDatabase();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState<string>(COLOR_OPTIONS[0]);
  const [saving, setSaving] = useState(false);

  const handleCreate = async () => {
    if (!name.trim()) {
      Alert.alert('Name Required', 'Please enter a project name.');
      return;
    }
    if (!db) return;
    setSaving(true);
    try {
      await createProject(db, { name: name.trim(), description: description.trim(), color });
      router.back();
    } catch (e) {
      Alert.alert('Error', 'Failed to create project.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <HeaderBar title="New Project" showBack />
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          <Text style={styles.label}>PROJECT NAME</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="e.g. Smith Residence"
            placeholderTextColor={Colors.textMuted}
            autoFocus
          />

          <Text style={styles.label}>DESCRIPTION (optional)</Text>
          <TextInput
            style={[styles.input, styles.multiline]}
            value={description}
            onChangeText={setDescription}
            placeholder="Notes about this project..."
            placeholderTextColor={Colors.textMuted}
            multiline
            numberOfLines={3}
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
        </Card>

        <Button title="Create Project" onPress={handleCreate} loading={saving} size="lg" />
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
  multiline: { height: 80, textAlignVertical: 'top' },
  colorRow: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  colorSwatch: {
    width: 36, height: 36, borderRadius: 18,
  },
  colorSelected: {
    borderWidth: 3, borderColor: Colors.text,
  },
});
