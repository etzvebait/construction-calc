import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Colors } from '../../constants/colors';
import { getProjectType } from '../../constants/projectTypes';
import type { Project } from '../../types/project';

interface ProjectCardProps {
  project: Project;
  onPress: () => void;
  onMenu?: () => void;
  onDelete?: () => void;
}

export function ProjectCard({ project, onPress, onMenu, onDelete }: ProjectCardProps) {
  const type = getProjectType(project.projectType);

  return (
    <TouchableOpacity style={[styles.card, { borderTopColor: project.color }]} onPress={onPress} activeOpacity={0.8}>
      <Text style={styles.icon}>{type.icon}</Text>
      <Text style={styles.name} numberOfLines={2}>{project.name}</Text>

      {onMenu && (
        <TouchableOpacity style={styles.badge} onPress={onMenu} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={styles.badgeText}>···</Text>
        </TouchableOpacity>
      )}
      {onDelete && (
        <TouchableOpacity style={styles.badge} onPress={onDelete} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={styles.badgeText}>×</Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 95,
    height: 95,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    borderTopWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },
  icon: { fontSize: 24, marginBottom: 6 },
  name: {
    color: Colors.text,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 14,
  },
  badge: {
    position: 'absolute',
    top: 6,
    right: 8,
  },
  badgeText: {
    color: Colors.textMuted,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 1,
  },
});
