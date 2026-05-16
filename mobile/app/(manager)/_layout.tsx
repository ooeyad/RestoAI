import { Tabs, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '@/theme';
import { Text } from '@/components';
import { useRoleStore } from '@/store/role';
import { useAuthStore } from '@/store/auth';

export default function ManagerLayout() {
  const router = useRouter();
  const reset = useRoleStore((s) => s.reset);
  const clearAuth = useAuthStore((s) => s.clear);
  const signOut = () => {
    clearAuth();
    reset();
    router.replace('/');
  };
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.info,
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
              <Text variant="caption" color="info">Switch role</Text>
            </Pressable>
            <Text variant="small" color="mist">·</Text>
            <Pressable onPress={signOut}>
              <Text variant="caption" color="info">Sign out</Text>
            </Pressable>
          </View>
        ),
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Dashboard', tabBarIcon: ({ color, size }) => <Ionicons name="analytics" size={size} color={color} /> }} />
      <Tabs.Screen name="orders" options={{ title: 'Orders', tabBarIcon: ({ color, size }) => <Ionicons name="receipt" size={size} color={color} /> }} />
      <Tabs.Screen name="inventory" options={{ title: 'Inventory', tabBarIcon: ({ color, size }) => <Ionicons name="cube" size={size} color={color} /> }} />
      <Tabs.Screen name="qrcodes" options={{ title: 'QR codes', tabBarIcon: ({ color, size }) => <Ionicons name="qr-code" size={size} color={color} /> }} />
      <Tabs.Screen name="copilot" options={{ title: 'Copilot', tabBarIcon: ({ color, size }) => <Ionicons name="sparkles" size={size} color={color} /> }} />
    </Tabs>
  );
}
