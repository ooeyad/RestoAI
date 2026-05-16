import { ScrollView, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Screen, Text, Card, Button } from '@/components';
import { spacing, colors, radius } from '@/theme';
import { useTables } from '@/api/queries';
import { useRoleStore } from '@/store/role';

/**
 * Tables Manager: bind THIS device to a table. The Tables Manager is the only
 * role allowed to change the binding once locked.
 */
export default function BindDevice() {
  const router = useRouter();
  const restaurantId = useRoleStore((s) => s.restaurantId);
  const tableId = useRoleStore((s) => s.tableId);
  const tableName = useRoleStore((s) => s.tableName);
  const locked = useRoleStore((s) => s.locked);
  const setTable = useRoleStore((s) => s.setTable);
  const setLocked = useRoleStore((s) => s.setLocked);
  const { data: tables } = useTables(restaurantId ?? undefined);

  return (
    <Screen padded edges={['top']} scroll>
      <Text variant="h1" color="ink">Bind this device</Text>
      <Text variant="caption" color="smoke" style={{ marginBottom: spacing.lg }}>
        Pick which table this iPad serves. Lock to prevent accidental changes.
      </Text>

      <Card padded style={{ marginBottom: spacing.lg, backgroundColor: colors.sand }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: radius.md,
              backgroundColor: tableId ? colors.terracotta : colors.mist,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {tableId ? (
              <Text variant="bodyBold" color="ivory">{tableName}</Text>
            ) : (
              <Ionicons name="help" size={20} color={colors.ivory} />
            )}
          </View>
          <View style={{ flex: 1, marginLeft: spacing.md }}>
            <Text variant="bodyBold">
              {tableId ? `Bound to Table ${tableName}` : 'Not bound'}
            </Text>
            <Text variant="caption" color="smoke">
              {locked ? '🔒 Locked — only Tables Manager can change' : 'Unlocked'}
            </Text>
          </View>
          {tableId && (
            <Button
              label={locked ? 'Unlock' : 'Lock'}
              size="sm"
              variant="secondary"
              icon={locked ? 'lock-open' : 'lock-closed'}
              onPress={() => setLocked(!locked)}
            />
          )}
        </View>
      </Card>

      <View style={{ gap: spacing.sm }}>
        {tables
          ?.filter((t) => t.isActive)
          .map((t) => {
            const isCurrent = t.id === tableId;
            return (
              <Card
                key={t.id}
                padded
                onPress={() => setTable(t.id, t.name, true)}
                style={isCurrent ? { borderColor: colors.terracotta, borderWidth: 2 } : undefined}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: radius.md,
                      backgroundColor: isCurrent ? colors.terracotta : colors.terracottaSoft,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text variant="bodyBold" color={isCurrent ? 'ivory' : 'terracotta'}>
                      {t.name}
                    </Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: spacing.md }}>
                    <Text variant="bodyBold">Table {t.name}</Text>
                    <Text variant="caption" color="smoke">
                      Seats {t.capacity} · {t.location ?? '—'}
                    </Text>
                  </View>
                  {isCurrent && <Ionicons name="checkmark-circle" size={20} color={colors.terracotta} />}
                </View>
              </Card>
            );
          })}
      </View>

      {tableId && (
        <Button
          label="Preview as diner"
          icon="eye-outline"
          variant="secondary"
          fullWidth
          onPress={() => router.replace('/(diner)')}
          style={{ marginTop: spacing.xl }}
        />
      )}
    </Screen>
  );
}
