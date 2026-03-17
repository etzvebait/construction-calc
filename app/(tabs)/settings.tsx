import React from 'react';
import {
  ScrollView, View, Text, Switch, TouchableOpacity, StyleSheet, Platform, Alert,
} from 'react-native';
import { Colors } from '../../constants/colors';
import { HeaderBar } from '../../components/layout/HeaderBar';
import { Card } from '../../components/ui/Card';
import { Toggle } from '../../components/ui/Toggle';
import { useUnits } from '../../hooks/useUnits';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useShortcutsStore } from '../../store/useShortcutsStore';

export default function SettingsScreen() {
  const { system, toggleUnitSystem } = useUnits();
  const { defaultShowGrid, setDefaultShowGrid, hapticFeedback, setHapticFeedback } = useSettingsStore();
  const { shortcuts, removeShortcut } = useShortcutsStore();

  function confirmClearShortcuts() {
    Alert.alert('Clear Shortcuts', 'Remove all pinned shortcuts from the home screen?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear All', style: 'destructive',
        onPress: () => shortcuts.forEach(s => removeShortcut(s.id)),
      },
    ]);
  }

  return (
    <View style={styles.container}>
      <HeaderBar title="Settings" />
      <ScrollView contentContainerStyle={styles.content}>

        {/* ── Measurements ── */}
        <Text style={styles.section}>MEASUREMENTS</Text>
        <Card>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>Unit System</Text>
              <Text style={styles.rowSub}>Imperial (ft / in) or Metric (m / cm)</Text>
            </View>
            <Toggle
              options={[{ value: 'imperial', label: 'IMP' }, { value: 'metric', label: 'MET' }]}
              value={system}
              onChange={toggleUnitSystem}
            />
          </View>
        </Card>

        {/* ── Sketch ── */}
        <Text style={styles.section}>SKETCH</Text>
        <Card>
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>Show Grid by Default</Text>
              <Text style={styles.rowSub}>Display background grid when opening Sketch</Text>
            </View>
            <Switch
              value={defaultShowGrid}
              onValueChange={setDefaultShowGrid}
              trackColor={{ false: Colors.border, true: Colors.primary }}
              thumbColor={Colors.text}
            />
          </View>
        </Card>

        {/* ── Feedback ── */}
        {Platform.OS !== 'web' && (
          <>
            <Text style={styles.section}>FEEDBACK</Text>
            <Card>
              <View style={styles.row}>
                <View style={styles.rowText}>
                  <Text style={styles.rowLabel}>Haptic Feedback</Text>
                  <Text style={styles.rowSub}>Vibrate on calculate and save actions</Text>
                </View>
                <Switch
                  value={hapticFeedback}
                  onValueChange={setHapticFeedback}
                  trackColor={{ false: Colors.border, true: Colors.primary }}
                  thumbColor={Colors.text}
                />
              </View>
            </Card>
          </>
        )}

        {/* ── Home Shortcuts ── */}
        <Text style={styles.section}>HOME SHORTCUTS</Text>
        <Card>
          <View style={[styles.row, styles.rowBorder]}>
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>Pinned Shortcuts</Text>
              <Text style={styles.rowSub}>
                {shortcuts.length === 0
                  ? 'None — tap ⊕ on any screen to pin'
                  : `${shortcuts.length} shortcut${shortcuts.length !== 1 ? 's' : ''} pinned`}
              </Text>
            </View>
          </View>

          {shortcuts.length > 0 && (
            <>
              {shortcuts.map((s, i) => (
                <View
                  key={s.id}
                  style={[styles.shortcutRow, i < shortcuts.length - 1 && styles.rowBorder]}
                >
                  <Text style={styles.shortcutIcon}>{s.icon}</Text>
                  <Text style={styles.shortcutLabel}>{s.label}</Text>
                  <TouchableOpacity onPress={() => removeShortcut(s.id)} style={styles.removeBtn}>
                    <Text style={styles.removeBtnText}>Remove</Text>
                  </TouchableOpacity>
                </View>
              ))}
              <TouchableOpacity style={styles.clearRow} onPress={confirmClearShortcuts}>
                <Text style={styles.clearText}>Clear All Shortcuts</Text>
              </TouchableOpacity>
            </>
          )}
        </Card>

        {/* ── About ── */}
        <Text style={styles.section}>ABOUT</Text>
        <Card>
          <View style={[styles.row, styles.rowBorder]}>
            <Text style={styles.rowLabel}>App</Text>
            <Text style={styles.rowValue}>Construction Calc</Text>
          </View>
          <View style={[styles.row, styles.rowBorder]}>
            <Text style={styles.rowLabel}>Version</Text>
            <Text style={styles.rowValue}>1.0.0</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Platform</Text>
            <Text style={styles.rowValue}>
              {Platform.OS === 'web' ? 'Web' : Platform.OS === 'ios' ? 'iOS' : 'Android'}
            </Text>
          </View>
        </Card>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 40 },

  section: {
    color: Colors.textMuted, fontSize: 11, fontWeight: '700',
    letterSpacing: 1.5, marginBottom: 10, marginTop: 20,
  },

  // ── rows ──
  row: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingVertical: 12,
  },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.border },
  rowText: { flex: 1, marginRight: 12 },
  rowLabel: { color: Colors.text, fontSize: 15, fontWeight: '600' },
  rowSub: { color: Colors.textSecondary, fontSize: 12, marginTop: 2 },
  rowValue: { color: Colors.textSecondary, fontSize: 14 },

  // ── shortcuts list ──
  shortcutRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 10,
  },
  shortcutIcon: { fontSize: 18, marginRight: 10 },
  shortcutLabel: { flex: 1, color: Colors.text, fontSize: 14 },
  removeBtn: { paddingHorizontal: 8, paddingVertical: 4 },
  removeBtnText: { color: Colors.error, fontSize: 13, fontWeight: '600' },
  clearRow: {
    paddingTop: 12, alignItems: 'center',
    borderTopWidth: 1, borderTopColor: Colors.border, marginTop: 4,
  },
  clearText: { color: Colors.error, fontSize: 14, fontWeight: '600' },
});
