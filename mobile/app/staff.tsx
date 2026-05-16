import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Screen, Text, Card } from '@/components';
import { colors, spacing, radius, shadows } from '@/theme';
import { useRoleStore, type Role } from '@/store/role';
import { useAuthStore } from '@/store/auth';

interface RoleEntry {
  id: Exclude<Role, 'diner'>;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  gradient: [string, string];
}

const ROLES: RoleEntry[] = [
  {
    id: 'waiter',
    title: 'Waiter',
    subtitle: 'Deliver ready orders, answer table calls',
    icon: 'walk-outline',
    gradient: ['#3F5E40', '#2A4A3A'],
  },
  {
    id: 'kitchen',
    title: 'Kitchen Manager',
    subtitle: 'Track tickets, mark orders ready',
    icon: 'flame-outline',
    gradient: ['#C8553D', '#A33E2A'],
  },
  {
    id: 'tables',
    title: 'Tables Manager',
    subtitle: 'Bind devices to tables, print QR codes',
    icon: 'grid-outline',
    gradient: ['#5B7B9A', '#3D5973'],
  },
  {
    id: 'manager',
    title: 'Manager (Dashboard)',
    subtitle: 'KPIs, copilot, sales analytics',
    icon: 'analytics-outline',
    gradient: ['#E89A3C', '#C8553D'],
  },
];

export default function StaffPicker() {
  const router = useRouter();
  const { user, clear: clearAuth } = useAuthStore();
  const setRole = useRoleStore((s) => s.setRole);

  const choose = (entry: RoleEntry) => {
    if (user) {
      const role = user.role;
      const fits =
        (entry.id === 'manager' && (role === 'OWNER' || role === 'MANAGER')) ||
        (entry.id === 'waiter' && (role === 'OWNER' || role === 'MANAGER' || role === 'WAITER' || role === 'CASHIER')) ||
        (entry.id === 'kitchen' && (role === 'OWNER' || role === 'MANAGER' || role === 'CHEF')) ||
        (entry.id === 'tables' && (role === 'OWNER' || role === 'MANAGER'));
      if (fits) {
        setRole(entry.id);
        router.replace(`/(${entry.id})`);
        return;
      }
      clearAuth();
    }
    router.push({ pathname: '/login', params: { role: entry.id } });
  };

  return (
    <Screen padded edges={['top']}>
      <Pressable onPress={() => router.replace('/(diner)')} style={{ marginBottom: spacing.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="arrow-back" size={20} color={colors.ink} />
          <Text variant="caption" color="charcoal" style={{ marginLeft: 6 }}>
            Back to dining
          </Text>
        </View>
      </Pressable>

      <Text variant="caption" color="terracotta" style={{ letterSpacing: 2 }}>
        STAFF
      </Text>
      <Text variant="display" color="ink" style={{ marginTop: spacing.sm }}>
        Pick your role.
      </Text>
      <Text variant="body" color="smoke" style={{ marginTop: spacing.sm, marginBottom: spacing.xl }}>
        Each role has its own login. Sign out when you're done.
      </Text>

      <View style={{ gap: spacing.md }}>
        {ROLES.map((r) => (
          <Card key={r.id} padded={false} elevated onPress={() => choose(r)} style={styles.roleCard}>
            <LinearGradient
              colors={r.gradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.iconBubble}
            >
              <Ionicons name={r.icon} size={24} color={colors.ivory} />
            </LinearGradient>
            <View style={{ flex: 1, marginLeft: spacing.lg }}>
              <Text variant="h3" color="ink">{r.title}</Text>
              <Text variant="caption" color="smoke" style={{ marginTop: 2 }}>
                {r.subtitle}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Ionicons name="lock-closed" size={14} color={colors.smoke} />
              <Ionicons name="chevron-forward" size={20} color={colors.smoke} />
            </View>
          </Card>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
  },
  iconBubble: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.sm,
  },
});
