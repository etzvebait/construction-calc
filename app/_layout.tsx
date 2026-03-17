import React, { Component, type PropsWithChildren } from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Colors } from '../constants/colors';

// Enable gesture handler on web
if (Platform.OS === 'web') {
  const { enableExperimentalWebImplementation } = require('react-native-gesture-handler');
  enableExperimentalWebImplementation?.(true);
}

class ErrorBoundary extends Component<PropsWithChildren, { error: string | null }> {
  state = { error: null };
  static getDerivedStateFromError(e: Error) {
    return { error: e.message };
  }
  render() {
    if (this.state.error) {
      return (
        <View style={eb.container}>
          <Text style={eb.title}>Something went wrong</Text>
          <Text style={eb.message}>{this.state.error}</Text>
          <Text style={eb.hint}>Reload the page to retry</Text>
        </View>
      );
    }
    return this.props.children;
  }
}

const eb = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center', padding: 32 },
  title: { color: Colors.error, fontSize: 20, fontWeight: '700', marginBottom: 12 },
  message: { color: Colors.textSecondary, fontSize: 14, textAlign: 'center', marginBottom: 16 },
  hint: { color: Colors.textMuted, fontSize: 12 },
});

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <ErrorBoundary>
        <StatusBar style="light" backgroundColor="#1a1f2e" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
        </Stack>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
});
