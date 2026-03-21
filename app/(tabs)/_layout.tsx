import React from 'react';
import { Tabs } from 'expo-router';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Colors } from '../../constants/colors';

// Route names that should appear as tabs (all others are hidden push screens)
const VISIBLE_TABS = new Set([
  'index',
  'area/index',
  'area/canvas',
  'framing/index',
  'stairs',
  'roofing/index',
  'projects/index',
  'settings',
]);

function TabIcon({ icon }: { icon: string }) {
  return <Text style={{ fontSize: 18, lineHeight: 22 }}>{icon}</Text>;
}

function CustomTabBar({ state, descriptors, navigation, insets }: any) {
  const paddingBottom = Math.max(insets?.bottom ?? 0, Platform.OS === 'ios' ? 16 : 6);
  const visibleRoutes = state.routes.filter((r: any) => VISIBLE_TABS.has(r.name));

  return (
    <View style={[styles.bar, { paddingBottom }]}>
      {visibleRoutes.map((route: any, idx: number) => {
        const { options } = descriptors[route.key];
        const realIdx   = state.routes.findIndex((r: any) => r.key === route.key);
        const isFocused = state.index === realIdx;
        const color     = isFocused ? Colors.primary : Colors.textMuted;
        const label     = (options.title ?? route.name) as string;
        const icon      = options.tabBarIcon?.({ color, focused: isFocused, size: 22 });

        return (
          <React.Fragment key={route.key}>
            {/* Divider between tabs */}
            {idx > 0 && <View style={styles.divider} />}

            <TouchableOpacity
              style={[styles.tab, isFocused && styles.tabActive]}
              onPress={() => {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!isFocused && !event.defaultPrevented) {
                  navigation.navigate(route.name);
                }
              }}
              onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
              activeOpacity={0.75}
            >
              <View style={[styles.tabInner, isFocused && styles.tabInnerActive]}>
                {icon}
                <Text style={[styles.label, { color }, isFocused && styles.labelActive]}>
                  {label}
                </Text>
              </View>
            </TouchableOpacity>
          </React.Fragment>
        );
      })}
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Home', tabBarIcon: ({ color }) => <TabIcon icon="🏠" /> }}
      />
      <Tabs.Screen
        name="area/index"
        options={{ title: 'Area', tabBarIcon: ({ color }) => <TabIcon icon="📐" /> }}
      />
      <Tabs.Screen
        name="area/canvas"
        options={{ title: 'Sketch', tabBarIcon: ({ color }) => <TabIcon icon="✏️" /> }}
      />
      <Tabs.Screen
        name="framing/index"
        options={{ title: 'Framing', tabBarIcon: ({ color }) => <TabIcon icon="🔨" /> }}
      />
      <Tabs.Screen
        name="stairs"
        options={{ title: 'Stairs', tabBarIcon: ({ color }) => <TabIcon icon="🪜" /> }}
      />
      <Tabs.Screen
        name="roofing/index"
        options={{ title: 'Roofing', tabBarIcon: ({ color }) => <TabIcon icon="🏚" /> }}
      />
      <Tabs.Screen
        name="projects/index"
        options={{ title: 'Projects', tabBarIcon: ({ color }) => <TabIcon icon="📁" /> }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: 'Settings', tabBarIcon: ({ color }) => <TabIcon icon="⚙️" /> }}
      />

      {/* Hidden screens — accessible via push navigation only */}
      <Tabs.Screen name="framing/studs"     options={{ href: null }} />
      <Tabs.Screen name="framing/blocking"  options={{ href: null }} />
      <Tabs.Screen name="framing/rake-wall" options={{ href: null }} />
      <Tabs.Screen name="roofing/rafter"    options={{ href: null }} />
      <Tabs.Screen name="roofing/pitch"     options={{ href: null }} />
      <Tabs.Screen name="roofing/area"      options={{ href: null }} />
      <Tabs.Screen name="roofing/hip-ridge" options={{ href: null }} />
      <Tabs.Screen name="projects/new"      options={{ href: null }} />
      <Tabs.Screen name="projects/draw"     options={{ href: null }} />
      <Tabs.Screen name="projects/[id]"     options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 6,
  },

  // Each tab takes equal space
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabActive: {
    // subtle highlight behind active tab
  },

  tabInner: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderRadius: 8,
    minWidth: 48,
  },
  tabInnerActive: {
    backgroundColor: `${Colors.primary}18`, // primary at ~10% opacity
  },

  label: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 2,
    textAlign: 'center',
  },
  labelActive: {
    fontWeight: '800',
    color: Colors.primary,
  },

  // Vertical divider between tabs
  divider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border,
    alignSelf: 'stretch',
    marginVertical: 8,
  },
});
