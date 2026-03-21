import React, { useState } from 'react';
import {
  ScrollView, View, Text, Switch, TouchableOpacity, StyleSheet, Platform, Alert, TextInput,
} from 'react-native';
import { Colors } from '../../constants/colors';
import { HeaderBar } from '../../components/layout/HeaderBar';
import { Card } from '../../components/ui/Card';
import { Toggle } from '../../components/ui/Toggle';
import { useUnits } from '../../hooks/useUnits';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useShortcutsStore } from '../../store/useShortcutsStore';
import { usePresetsStore } from '../../store/usePresetsStore';
import type { LumberPreset, OCPreset } from '../../store/usePresetsStore';

// ── helpers ──────────────────────────────────────────────────────────────────

function fmtLumberDim(mm: number, isImperial: boolean) {
  return isImperial ? `${(mm / 25.4).toFixed(2)}"` : `${Math.round(mm)}mm`;
}

function fmtOCSpacing(mm: number, isImperial: boolean) {
  return isImperial ? `${(mm / 25.4).toFixed(1)}"` : `${Math.round(mm)}mm`;
}

function parseToMm(val: string, isImperial: boolean): number {
  const v = parseFloat(val);
  if (isNaN(v) || v <= 0) return 0;
  return isImperial ? v * 25.4 : v; // in→mm or mm
}

export default function SettingsScreen() {
  const { system, toggleUnitSystem, isImperial } = useUnits();
  const { defaultShowGrid, setDefaultShowGrid, hapticFeedback, setHapticFeedback } = useSettingsStore();
  const { shortcuts, removeShortcut } = useShortcutsStore();
  const {
    imperialLumber, metricLumber, imperialOC, metricOC,
    addLumber, updateLumber, deleteLumber,
    addOC, updateOC, deleteOC,
    resetToDefaults,
  } = usePresetsStore();

  const presetSystem = isImperial ? 'imperial' : 'metric';
  const lumberPresets = isImperial ? imperialLumber : metricLumber;
  const ocPresets     = isImperial ? imperialOC     : metricOC;
  const dimUnit       = isImperial ? 'in' : 'mm';
  const spacingUnit   = isImperial ? 'in' : 'mm';

  // ── Add-lumber form state ──
  const [addingLumber, setAddingLumber] = useState(false);
  const [newLumberLabel, setNewLumberLabel] = useState('');
  const [newLumberWidth, setNewLumberWidth] = useState('');
  const [newLumberDepth, setNewLumberDepth] = useState('');

  // ── Edit-lumber inline state ──
  const [editLumberId, setEditLumberId] = useState<string | null>(null);
  const [editLumberLabel, setEditLumberLabel] = useState('');
  const [editLumberWidth, setEditLumberWidth] = useState('');
  const [editLumberDepth, setEditLumberDepth] = useState('');

  // ── Add-OC form state ──
  const [addingOC, setAddingOC] = useState(false);
  const [newOCLabel, setNewOCLabel] = useState('');
  const [newOCSpacing, setNewOCSpacing] = useState('');

  // ── Edit-OC inline state ──
  const [editOCId, setEditOCId] = useState<string | null>(null);
  const [editOCLabel, setEditOCLabel] = useState('');
  const [editOCSpacing, setEditOCSpacing] = useState('');

  function confirmClearShortcuts() {
    Alert.alert('Clear Shortcuts', 'Remove all pinned shortcuts from the home screen?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear All', style: 'destructive',
        onPress: () => shortcuts.forEach(s => removeShortcut(s.id)) },
    ]);
  }

  function confirmResetPresets() {
    Alert.alert('Reset Presets', 'Restore all lumber and OC spacing presets to defaults?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: resetToDefaults },
    ]);
  }

  function handleSaveLumber() {
    const widthMm = parseToMm(newLumberWidth, isImperial);
    const depthMm = parseToMm(newLumberDepth, isImperial);
    if (!newLumberLabel.trim() || widthMm <= 0 || depthMm <= 0) {
      Alert.alert('Invalid', 'Label, width and depth are required.');
      return;
    }
    addLumber(presetSystem, { label: newLumberLabel.trim(), widthMm, depthMm });
    setAddingLumber(false);
    setNewLumberLabel(''); setNewLumberWidth(''); setNewLumberDepth('');
  }

  function startEditLumber(p: LumberPreset) {
    setEditLumberId(p.id);
    setEditLumberLabel(p.label);
    setEditLumberWidth(isImperial ? (p.widthMm / 25.4).toFixed(2) : String(Math.round(p.widthMm)));
    setEditLumberDepth(isImperial ? (p.depthMm / 25.4).toFixed(2) : String(Math.round(p.depthMm)));
  }

  function handleUpdateLumber() {
    if (!editLumberId) return;
    const widthMm = parseToMm(editLumberWidth, isImperial);
    const depthMm = parseToMm(editLumberDepth, isImperial);
    if (!editLumberLabel.trim() || widthMm <= 0 || depthMm <= 0) {
      Alert.alert('Invalid', 'Label, width and depth are required.');
      return;
    }
    updateLumber(presetSystem, editLumberId, { label: editLumberLabel.trim(), widthMm, depthMm });
    setEditLumberId(null);
  }

  function handleSaveOC() {
    const spacingMm = parseToMm(newOCSpacing, isImperial);
    if (!newOCLabel.trim() || spacingMm <= 0) {
      Alert.alert('Invalid', 'Label and spacing are required.');
      return;
    }
    addOC(presetSystem, { label: newOCLabel.trim(), spacingMm });
    setAddingOC(false);
    setNewOCLabel(''); setNewOCSpacing('');
  }

  function startEditOC(p: OCPreset) {
    setEditOCId(p.id);
    setEditOCLabel(p.label);
    setEditOCSpacing(isImperial ? (p.spacingMm / 25.4).toFixed(1) : String(Math.round(p.spacingMm)));
  }

  function handleUpdateOC() {
    if (!editOCId) return;
    const spacingMm = parseToMm(editOCSpacing, isImperial);
    if (!editOCLabel.trim() || spacingMm <= 0) {
      Alert.alert('Invalid', 'Label and spacing are required.');
      return;
    }
    updateOC(presetSystem, editOCId, { label: editOCLabel.trim(), spacingMm });
    setEditOCId(null);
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

        {/* ── Framing Presets ── */}
        <Text style={styles.section}>
          FRAMING PRESETS ({isImperial ? 'IMPERIAL' : 'METRIC'})
        </Text>

        {/* Lumber presets */}
        <Card style={styles.presetCard}>
          <Text style={styles.presetSubhead}>LUMBER SIZES</Text>
          {lumberPresets.map((p, i) => (
            <View key={p.id}>
              {editLumberId === p.id ? (
                <View style={styles.editForm}>
                  <TextInput
                    style={styles.editInput}
                    value={editLumberLabel}
                    onChangeText={setEditLumberLabel}
                    placeholder="Label"
                    placeholderTextColor={Colors.textMuted}
                  />
                  <View style={styles.editRow}>
                    <View style={styles.editHalf}>
                      <Text style={styles.editHint}>Width ({dimUnit})</Text>
                      <TextInput
                        style={styles.editInput}
                        value={editLumberWidth}
                        onChangeText={setEditLumberWidth}
                        keyboardType="decimal-pad"
                      />
                    </View>
                    <View style={styles.editHalf}>
                      <Text style={styles.editHint}>Depth ({dimUnit})</Text>
                      <TextInput
                        style={styles.editInput}
                        value={editLumberDepth}
                        onChangeText={setEditLumberDepth}
                        keyboardType="decimal-pad"
                      />
                    </View>
                  </View>
                  <View style={styles.editActions}>
                    <TouchableOpacity style={styles.saveBtn} onPress={handleUpdateLumber}>
                      <Text style={styles.saveBtnTxt}>Save</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => setEditLumberId(null)}>
                      <Text style={styles.cancelTxt}>Cancel</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <View style={[styles.presetRow, i < lumberPresets.length - 1 && styles.rowBorder]}>
                  <TouchableOpacity style={styles.presetInfo} onPress={() => startEditLumber(p)}>
                    <Text style={styles.presetLabel}>{p.label}</Text>
                    <Text style={styles.presetDim}>
                      {fmtLumberDim(p.widthMm, isImperial)} × {fmtLumberDim(p.depthMm, isImperial)}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => Alert.alert('Delete', `Delete "${p.label}"?`, [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => deleteLumber(presetSystem, p.id) },
                    ])}
                  >
                    <Text style={styles.deleteBtn}>✕</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ))}

          {addingLumber ? (
            <View style={styles.editForm}>
              <TextInput
                style={styles.editInput}
                value={newLumberLabel}
                onChangeText={setNewLumberLabel}
                placeholder="Label (e.g. 50×100)"
                placeholderTextColor={Colors.textMuted}
                autoFocus
              />
              <View style={styles.editRow}>
                <View style={styles.editHalf}>
                  <Text style={styles.editHint}>Width ({dimUnit})</Text>
                  <TextInput
                    style={styles.editInput}
                    value={newLumberWidth}
                    onChangeText={setNewLumberWidth}
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={styles.editHalf}>
                  <Text style={styles.editHint}>Depth ({dimUnit})</Text>
                  <TextInput
                    style={styles.editInput}
                    value={newLumberDepth}
                    onChangeText={setNewLumberDepth}
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>
              <View style={styles.editActions}>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSaveLumber}>
                  <Text style={styles.saveBtnTxt}>Add</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => { setAddingLumber(false); setNewLumberLabel(''); setNewLumberWidth(''); setNewLumberDepth(''); }}>
                  <Text style={styles.cancelTxt}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <TouchableOpacity style={styles.addRow} onPress={() => setAddingLumber(true)}>
              <Text style={styles.addTxt}>+ Add Lumber Size</Text>
            </TouchableOpacity>
          )}
        </Card>

        {/* OC spacing presets */}
        <Card style={styles.presetCard}>
          <Text style={styles.presetSubhead}>OC SPACINGS</Text>
          {ocPresets.map((p, i) => (
            <View key={p.id}>
              {editOCId === p.id ? (
                <View style={styles.editForm}>
                  <TextInput
                    style={styles.editInput}
                    value={editOCLabel}
                    onChangeText={setEditOCLabel}
                    placeholder="Label"
                    placeholderTextColor={Colors.textMuted}
                  />
                  <Text style={styles.editHint}>Spacing ({spacingUnit})</Text>
                  <TextInput
                    style={styles.editInput}
                    value={editOCSpacing}
                    onChangeText={setEditOCSpacing}
                    keyboardType="decimal-pad"
                  />
                  <View style={styles.editActions}>
                    <TouchableOpacity style={styles.saveBtn} onPress={handleUpdateOC}>
                      <Text style={styles.saveBtnTxt}>Save</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => setEditOCId(null)}>
                      <Text style={styles.cancelTxt}>Cancel</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <View style={[styles.presetRow, i < ocPresets.length - 1 && styles.rowBorder]}>
                  <TouchableOpacity style={styles.presetInfo} onPress={() => startEditOC(p)}>
                    <Text style={styles.presetLabel}>{p.label}</Text>
                    <Text style={styles.presetDim}>{fmtOCSpacing(p.spacingMm, isImperial)}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => Alert.alert('Delete', `Delete "${p.label}"?`, [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => deleteOC(presetSystem, p.id) },
                    ])}
                  >
                    <Text style={styles.deleteBtn}>✕</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ))}

          {addingOC ? (
            <View style={styles.editForm}>
              <TextInput
                style={styles.editInput}
                value={newOCLabel}
                onChangeText={setNewOCLabel}
                placeholder="Label (e.g. 400mm)"
                placeholderTextColor={Colors.textMuted}
                autoFocus
              />
              <Text style={styles.editHint}>Spacing ({spacingUnit})</Text>
              <TextInput
                style={styles.editInput}
                value={newOCSpacing}
                onChangeText={setNewOCSpacing}
                keyboardType="decimal-pad"
              />
              <View style={styles.editActions}>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSaveOC}>
                  <Text style={styles.saveBtnTxt}>Add</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => { setAddingOC(false); setNewOCLabel(''); setNewOCSpacing(''); }}>
                  <Text style={styles.cancelTxt}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <TouchableOpacity style={styles.addRow} onPress={() => setAddingOC(true)}>
              <Text style={styles.addTxt}>+ Add OC Spacing</Text>
            </TouchableOpacity>
          )}
        </Card>

        <TouchableOpacity style={styles.resetPresetsBtn} onPress={confirmResetPresets}>
          <Text style={styles.resetPresetsTxt}>Reset All Presets to Defaults</Text>
        </TouchableOpacity>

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
                <View key={s.id} style={[styles.shortcutRow, i < shortcuts.length - 1 && styles.rowBorder]}>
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

  row: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingVertical: 12,
  },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.border },
  rowText: { flex: 1, marginRight: 12 },
  rowLabel: { color: Colors.text, fontSize: 15, fontWeight: '600' },
  rowSub: { color: Colors.textSecondary, fontSize: 12, marginTop: 2 },
  rowValue: { color: Colors.textSecondary, fontSize: 14 },

  // presets
  presetCard: { marginBottom: 8 },
  presetSubhead: {
    color: Colors.textMuted, fontSize: 10, fontWeight: '700',
    letterSpacing: 1.2, marginBottom: 8,
  },
  presetRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 10,
  },
  presetInfo: { flex: 1 },
  presetLabel: { color: Colors.text, fontSize: 14, fontWeight: '600' },
  presetDim: { color: Colors.textSecondary, fontSize: 12, marginTop: 1 },
  deleteBtn: { color: Colors.error, fontSize: 16, paddingHorizontal: 8, fontWeight: '700' },
  addRow: { paddingTop: 10, borderTopWidth: 1, borderTopColor: Colors.border, marginTop: 4 },
  addTxt: { color: Colors.primary, fontSize: 14, fontWeight: '600', textAlign: 'center' },

  // inline edit form
  editForm: { paddingVertical: 8, gap: 8 },
  editRow: { flexDirection: 'row', gap: 8 },
  editHalf: { flex: 1 },
  editHint: { color: Colors.textMuted, fontSize: 10, fontWeight: '600', marginBottom: 3 },
  editInput: {
    color: Colors.text, fontSize: 14,
    backgroundColor: Colors.background,
    borderWidth: 1, borderColor: Colors.primary,
    borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7,
  },
  editActions: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  saveBtn: {
    paddingHorizontal: 16, paddingVertical: 7, borderRadius: 6,
    backgroundColor: Colors.primary,
  },
  saveBtnTxt: { color: '#fff', fontSize: 13, fontWeight: '700' },
  cancelTxt: { color: Colors.textSecondary, fontSize: 13 },

  resetPresetsBtn: {
    marginTop: 4, marginBottom: 4, paddingVertical: 10, alignItems: 'center',
  },
  resetPresetsTxt: { color: Colors.textMuted, fontSize: 13, fontWeight: '600' },

  // shortcuts
  shortcutRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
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
