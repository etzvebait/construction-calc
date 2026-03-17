import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { Colors } from '../../constants/colors';
import { PINNABLE_ROUTES } from '../../constants/pinnableRoutes';
import { useShortcutsStore } from '../../store/useShortcutsStore';

interface HeaderBarProps {
  title: string;
  showBack?: boolean;
  right?: React.ReactNode;
}

export function HeaderBar({ title, showBack = false, right }: HeaderBarProps) {
  const router   = useRouter();
  const pathname = usePathname();
  const { hasShortcut, addShortcut, removeShortcut } = useShortcutsStore();

  const routeMeta = PINNABLE_ROUTES[pathname];
  const pinned    = routeMeta ? hasShortcut(pathname) : false;

  function togglePin() {
    if (!routeMeta) return;
    if (pinned) {
      removeShortcut(pathname);
    } else {
      addShortcut({ id: pathname, label: routeMeta.label, icon: routeMeta.icon, route: routeMeta.navRoute });
    }
  }

  return (
    <View style={styles.container}>
      {showBack ? (
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.7}>
          <Text style={styles.backIcon}>‹</Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.backBtn} />
      )}

      <Text style={styles.title} numberOfLines={1}>{title}</Text>

      <View style={styles.rightSlot}>
        {/* Custom right content from parent */}
        {right ?? null}

        {/* Auto pin button for every pinnable route */}
        {routeMeta && (
          <TouchableOpacity onPress={togglePin} style={styles.pinBtn} activeOpacity={0.7}>
            <Text style={[styles.pinIcon, pinned && styles.pinIconActive]}>
              {pinned ? '📌' : '⊕'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backBtn: {
    width: 36,
    alignItems: 'flex-start',
  },
  backIcon: {
    color: Colors.primary,
    fontSize: 28,
    fontWeight: '300',
    lineHeight: 32,
  },
  title: {
    flex: 1,
    color: Colors.text,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  rightSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 36,
    justifyContent: 'flex-end',
  },
  pinBtn: {
    padding: 2,
  },
  pinIcon: {
    fontSize: 18,
    color: Colors.textMuted,
  },
  pinIconActive: {
    color: Colors.warning,
  },
});
