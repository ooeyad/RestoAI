import { useState } from 'react';
import { View, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen, Text, Button, Input } from '@/components';
import { colors, spacing, radius } from '@/theme';
import { login } from '@/api/auth';
import { useAuthStore, type UserRole } from '@/store/auth';
import { useRoleStore, type Role } from '@/store/role';
import { ApiError } from '@/api/client';

interface RoleConfig {
  label: string;
  caption: string;
  defaultEmail: string;
  expectedRole: UserRole;
  gradient: [string, string];
}

const ROLE_CONFIG: Record<Exclude<Role, 'diner'>, RoleConfig> = {
  waiter: {
    label: 'Waiter sign-in',
    caption: 'Take orders and answer table calls.',
    defaultEmail: 'waiter@restoai.demo',
    expectedRole: 'WAITER',
    gradient: ['#3F5E40', '#2A4A3A'],
  },
  kitchen: {
    label: 'Kitchen sign-in',
    caption: 'See pending tickets, mark orders ready.',
    defaultEmail: 'owner@restoai.demo',
    expectedRole: 'CHEF',
    gradient: ['#C8553D', '#A33E2A'],
  },
  tables: {
    label: 'Tables manager',
    caption: 'Bind devices to tables. Print QR codes.',
    defaultEmail: 'manager@restoai.demo',
    expectedRole: 'MANAGER',
    gradient: ['#5B7B9A', '#3D5973'],
  },
  manager: {
    label: 'Manager dashboard',
    caption: 'Sales, inventory, copilot — full read access.',
    defaultEmail: 'manager@restoai.demo',
    expectedRole: 'MANAGER',
    gradient: ['#E89A3C', '#C8553D'],
  },
};

export default function LoginScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ role?: string }>();
  const role = (params.role as Exclude<Role, 'diner'> | undefined) ?? 'manager';
  const cfg = ROLE_CONFIG[role] ?? ROLE_CONFIG.manager;

  const setSession = useAuthStore((s) => s.setSession);
  const setRole = useRoleStore((s) => s.setRole);
  const setRestaurantId = useRoleStore((s) => s.setRestaurantId);

  const [email, setEmail] = useState(cfg.defaultEmail);
  const [password, setPassword] = useState('password123');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await login({
        email: email.trim(),
        password,
        expectedRole: cfg.expectedRole,
      });
      setSession(result.token, result.user);
      if (result.user.restaurantId) setRestaurantId(result.user.restaurantId);
      setRole(role);
      router.replace(`/(${role})`);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Could not sign in';
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen padded={false} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <LinearGradient
          colors={cfg.gradient}
          style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xxl, paddingBottom: spacing.xxl, borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl }}
        >
          <Pressable onPress={() => router.back()} style={{ marginBottom: spacing.lg }}>
            <Ionicons name="arrow-back" size={24} color={colors.ivory} />
          </Pressable>
          <Text variant="caption" style={{ color: colors.ivory, opacity: 0.8, letterSpacing: 1.5 }}>
            {cfg.label.toUpperCase()}
          </Text>
          <Text variant="display" style={{ color: colors.ivory, marginTop: spacing.sm }}>
            Welcome back.
          </Text>
          <Text variant="body" style={{ color: colors.ivory, opacity: 0.85, marginTop: spacing.sm }}>
            {cfg.caption}
          </Text>
        </LinearGradient>

        <View style={{ padding: spacing.lg, gap: spacing.md, marginTop: spacing.lg }}>
          <Input
            label="Email"
            icon="mail-outline"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            value={email}
            onChangeText={setEmail}
          />
          <Input
            label="Password"
            icon="lock-closed-outline"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            error={error ?? undefined}
          />
          <Button
            label="Sign in"
            size="lg"
            fullWidth
            loading={busy}
            onPress={submit}
            iconRight="arrow-forward"
            style={{ backgroundColor: cfg.gradient[0], marginTop: spacing.sm }}
          />
          <View style={{ marginTop: spacing.lg, padding: spacing.md, backgroundColor: colors.sand, borderRadius: radius.md }}>
            <Text variant="small" color="charcoal">
              Demo accounts (password: <Text variant="small" color="ink" style={{ fontWeight: '700' }}>password123</Text>)
            </Text>
            <Text variant="small" color="smoke" style={{ marginTop: 4 }}>
              owner@restoai.demo · manager@restoai.demo · waiter@restoai.demo
            </Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
