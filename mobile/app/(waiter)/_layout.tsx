import { Tabs, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '@/theme';
import { Text } from '@/components';
import { useRoleStore } from '@/store/role';
import { useAuthStore } from '@/store/auth';
import { useWaiterCalls } from '@/api/queries';

export default function WaiterLayout() {
  const router = useRouter();
  const reset = useRoleStore((s) => s.reset);
  const restaurantId = useRoleStore((s) => s.restaurantId);
  const clearAuth = useAuthStore((s) => s.clear);
  const { data: calls } = useWaiterCalls(restaurantId ?? undefined);
  const pendingCalls = calls?.filter((c) => c.status === 'PENDING').length ?? 0;
  const signOut = () => {
    clearAuth();
    reset();
    router.replace('/');
  };

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.basil,
        tabBarInactiveTintColor: colors.smoke,
        tabBarStyle: {
          backgroundColor: colors.ivory,
          borderTopColor: colors.border,
          height: 64,
          paddingTop: 6,
          paddingBottom: 8,
        },
        headerStyle: { backgroundColor: colors.cream },
        headerShadowVisible: false,
        headerTitleStyle: { color: colors.ink, fontSize: 18, fontWeight: '700' },
        headerRight: () => (
          <View style={{ flexDirection: 'row', paddingRight: spacing.lg, gap: spacing.lg, alignItems: 'center' }}>
            <Pressable onPress={() => router.push('/staff')}>
              <Text variant="caption" color="basil">Switch role</Text>
            </Pressable>
            <Text variant="small" color="mist">·</Text>
            <Pressable onPress={signOut}>
              <Text variant="caption" color="basil">Sign out</Text>
            </Pressable>
          </View>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Ready',
          tabBarIcon: ({ color, size }) => <Ionicons name="checkmark-done" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="calls"
        options={{
          title: 'Calls',
          tabBarBadge: pendingCalls > 0 ? pendingCalls : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.terracotta, color: colors.ivory },
          tabBarIcon: ({ color, size }) => <Ionicons name="hand-left" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="ai"
        options={{ title: 'Voice', tabBarIcon: ({ color, size }) => <Ionicons name="mic" size={size} color={color} /> }}
      />
      {/* Hide screens that moved out of the waiter scope */}
      <Tabs.Screen name="orders" options={{ href: null }} />
      <Tabs.Screen name="kitchen" options={{ href: null }} />
    </Tabs>
  );
}
