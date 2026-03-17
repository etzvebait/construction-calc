import React from 'react';
import { ScrollView, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Colors } from '../../../constants/colors';
import { HeaderBar } from '../../../components/layout/HeaderBar';

const TOOLS = [
  {
    route: '/(tabs)/roofing/rafter',
    icon: '📏',
    title: 'Rafter Cuts',
    desc: 'Length, plumb cut, bird\'s mouth',
  },
  {
    route: '/(tabs)/roofing/pitch',
    icon: '📐',
    title: 'Roof Pitch',
    desc: 'Rise/run ↔ angle conversion',
  },
  {
    route: '/(tabs)/roofing/area',
    icon: '🏚',
    title: 'Roof Area & Sheathing',
    desc: 'Surface area, sheet count, waste',
  },
  {
    route: '/(tabs)/roofing/hip-ridge',
    icon: '🔺',
    title: 'Hip & Ridge',
    desc: 'Ridge board and hip rafter lengths',
  },
];

export default function RoofingHub() {
  const router = useRouter();
  return (
    <View style={styles.container}>
      <HeaderBar title="Roofing" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.subtitle}>Select a roofing calculator</Text>
        {TOOLS.map((t) => (
          <TouchableOpacity
            key={t.route}
            style={styles.card}
            onPress={() => router.push(t.route as any)}
            activeOpacity={0.8}
          >
            <Text style={styles.icon}>{t.icon}</Text>
            <View style={styles.cardText}>
              <Text style={styles.cardTitle}>{t.title}</Text>
              <Text style={styles.cardDesc}>{t.desc}</Text>
            </View>
            <Text style={styles.arrow}>›</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16 },
  subtitle: { color: Colors.textSecondary, fontSize: 14, marginBottom: 16 },
  card: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.surface, borderRadius: 12,
    padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: Colors.border,
    borderLeftWidth: 4, borderLeftColor: Colors.roofing,
  },
  icon: { fontSize: 28, marginRight: 14 },
  cardText: { flex: 1 },
  cardTitle: { color: Colors.text, fontSize: 16, fontWeight: '700' },
  cardDesc: { color: Colors.textSecondary, fontSize: 13, marginTop: 2 },
  arrow: { color: Colors.textMuted, fontSize: 24, fontWeight: '300' },
});
