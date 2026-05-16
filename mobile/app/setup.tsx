import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen, Text, Button, Card } from '@/components';
import { colors, radius, spacing, shadows } from '@/theme';
import { useTables } from '@/api/queries';
import { useRoleStore } from '@/store/role';
import { useAuthStore } from '@/store/auth';

let CameraView: any = null;
let useCameraPermissions: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const cam = require('expo-camera');
  CameraView = cam.CameraView;
  useCameraPermissions = cam.useCameraPermissions;
} catch {
  /* not installed in this environment */
}

/**
 * First-launch setup screen. The Tables Manager is the gatekeeper:
 *  - If the device is locked AND no Tables Manager is signed in, show a wall.
 *  - Once a Tables Manager signs in, this screen exposes scan / pick.
 *  - On a fresh device (locked=false, no tableId), anyone can do a one-time scan
 *    so the iPad can be set up for the first time without staff intervention.
 */
export default function SetupScreen() {
  const router = useRouter();
  const restaurantId = useRoleStore((s) => s.restaurantId);
  const tableId = useRoleStore((s) => s.tableId);
  const tableName = useRoleStore((s) => s.tableName);
  const locked = useRoleStore((s) => s.locked);
  const setTable = useRoleStore((s) => s.setTable);
  const user = useAuthStore((s) => s.user);
  const isManager = user?.role === 'OWNER' || user?.role === 'MANAGER';

  const { data: tables } = useTables(restaurantId ?? undefined);
  const [mode, setMode] = useState<'pick' | 'scan'>(Platform.OS === 'web' ? 'pick' : 'scan');
  const [permission, requestPermission] = useCameraPermissions
    ? useCameraPermissions()
    : [{ granted: false }, async () => ({ granted: false })];
  const [scanned, setScanned] = useState(false);

  useEffect(() => {
    if (mode === 'scan' && CameraView && permission && !permission.granted) {
      requestPermission?.();
    }
  }, [mode, permission, requestPermission]);

  // Lock wall: device is locked and no manager is signed in.
  if (locked && !isManager) {
    return (
      <Screen padded edges={['top']}>
        <Card padded style={{ marginTop: spacing.xxxl, alignItems: 'center', paddingVertical: spacing.xxl }}>
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: radius.xl,
              backgroundColor: colors.terracotta,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="lock-closed" size={28} color={colors.ivory} />
          </View>
          <Text variant="h2" style={{ marginTop: spacing.lg }}>This device is locked</Text>
          <Text variant="caption" color="smoke" align="center" style={{ marginTop: spacing.sm, paddingHorizontal: spacing.md }}>
            Currently bound to <Text variant="caption" color="ink">Table {tableName}</Text>. Only a Tables Manager can change this.
          </Text>
          <Button
            label="Tables Manager sign-in"
            icon="log-in-outline"
            style={{ marginTop: spacing.xl, backgroundColor: colors.info }}
            onPress={() => router.push({ pathname: '/login', params: { role: 'tables' } })}
          />
          {tableId && (
            <Pressable onPress={() => router.replace('/(diner)')} style={{ marginTop: spacing.lg }}>
              <Text variant="caption" color="terracotta">Back to dining</Text>
            </Pressable>
          )}
        </Card>
      </Screen>
    );
  }

  const apply = (id: string, name: string) => {
    setTable(id, name, isManager); // lock automatically when manager binds
    router.replace('/(diner)');
  };

  const onScan = ({ data }: { data: string }) => {
    if (scanned) return;
    setScanned(true);
    try {
      const parsed = JSON.parse(data);
      if (parsed?.tableId) {
        const t = tables?.find((x) => x.id === parsed.tableId);
        apply(parsed.tableId, t?.name ?? parsed.tableName ?? 'Table');
        return;
      }
    } catch {
      /* fall through */
    }
    const t = tables?.find((x) => x.id === data || x.name === data);
    if (t) apply(t.id, t.name);
    else setTimeout(() => setScanned(false), 1500);
  };

  return (
    <Screen padded={false} edges={['top']}>
      <LinearGradient
        colors={['#FBF6EE', '#F4D6CD']}
        style={{
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.xl,
          paddingBottom: spacing.xl,
          borderBottomLeftRadius: radius.xl,
          borderBottomRightRadius: radius.xl,
        }}
      >
        {tableId && (
          <Pressable onPress={() => router.replace('/(diner)')} style={{ marginBottom: spacing.lg }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="arrow-back" size={20} color={colors.ink} />
              <Text variant="caption" color="charcoal" style={{ marginLeft: 6 }}>Back</Text>
            </View>
          </Pressable>
        )}
        <Text variant="caption" color="terracotta" style={{ letterSpacing: 1.5 }}>
          DEVICE SETUP
        </Text>
        <Text variant="display" color="ink" style={{ marginTop: spacing.sm }}>
          Which table is this?
        </Text>
        <Text variant="body" color="smoke" style={{ marginTop: spacing.sm }}>
          {isManager
            ? 'Scan or pick — the device will lock to this table.'
            : 'First-time setup. Once bound, only a Tables Manager can change this.'}
        </Text>
      </LinearGradient>

      <View style={{ flexDirection: 'row', padding: spacing.lg, gap: spacing.sm }}>
        <Pressable
          onPress={() => setMode('scan')}
          style={[styles.tab, mode === 'scan' && styles.tabActive]}
        >
          <Ionicons name="qr-code-outline" size={16} color={mode === 'scan' ? colors.ivory : colors.charcoal} />
          <Text variant="caption" color={mode === 'scan' ? 'ivory' : 'charcoal'} style={{ marginLeft: 6 }}>
            Scan QR
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setMode('pick')}
          style={[styles.tab, mode === 'pick' && styles.tabActive]}
        >
          <Ionicons name="list-outline" size={16} color={mode === 'pick' ? colors.ivory : colors.charcoal} />
          <Text variant="caption" color={mode === 'pick' ? 'ivory' : 'charcoal'} style={{ marginLeft: 6 }}>
            Pick from list
          </Text>
        </Pressable>
      </View>

      {mode === 'scan' ? (
        <View style={{ flex: 1, paddingHorizontal: spacing.lg }}>
          {!CameraView ? (
            <Card padded>
              <Text variant="bodyBold">Camera not available</Text>
              <Text variant="caption" color="smoke" style={{ marginTop: 4 }}>
                Use "Pick from list" instead.
              </Text>
            </Card>
          ) : !permission?.granted ? (
            <Card padded>
              <Text variant="bodyBold">Camera permission needed</Text>
              <Text variant="caption" color="smoke" style={{ marginTop: 4, marginBottom: spacing.md }}>
                We use the camera only to read the table's QR code.
              </Text>
              <Button label="Grant access" onPress={requestPermission} />
            </Card>
          ) : (
            <View style={{ flex: 1, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#000' }}>
              <CameraView
                style={{ flex: 1 }}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={scanned ? undefined : onScan}
              />
              <View style={styles.scanOverlay} pointerEvents="none">
                <View style={styles.scanFrame} />
                <Text variant="caption" style={{ color: colors.ivory, marginTop: spacing.md }}>
                  Align the QR inside the frame
                </Text>
              </View>
            </View>
          )}
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl }}>
          {tables
            ?.filter((t) => t.isActive)
            .map((t) => (
              <Card key={t.id} padded onPress={() => apply(t.id, t.name)}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: radius.md,
                      backgroundColor: colors.terracottaSoft,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text variant="bodyBold" color="terracotta">{t.name}</Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: spacing.md }}>
                    <Text variant="bodyBold">Table {t.name}</Text>
                    <Text variant="caption" color="smoke">
                      Seats {t.capacity} · {t.location ?? '—'}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.smoke} />
                </View>
              </Card>
            ))}
        </ScrollView>
      )}

      {!tableId && !isManager && (
        <View style={{ padding: spacing.lg }}>
          <Pressable onPress={() => router.push({ pathname: '/login', params: { role: 'tables' } })}>
            <Text variant="caption" color="info" align="center">
              Tables Manager? Sign in →
            </Text>
          </Pressable>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    backgroundColor: colors.ivory,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  tabActive: {
    backgroundColor: colors.terracotta,
    borderColor: colors.terracotta,
  },
  scanOverlay: {
    position: 'absolute',
    inset: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanFrame: {
    width: 240,
    height: 240,
    borderColor: colors.ivory,
    borderWidth: 3,
    borderRadius: radius.lg,
    backgroundColor: 'transparent',
  },
});
