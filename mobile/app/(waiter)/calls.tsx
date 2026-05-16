import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen, Text, Card, Button, Badge } from '@/components';
import { colors, radius, spacing } from '@/theme';
import { useRoleStore } from '@/store/role';
import { useAuthStore } from '@/store/auth';
import { useUpdateWaiterCall, useWaiterCalls } from '@/api/queries';
import { relativeTime } from '@/lib/format';

export default function WaiterCalls() {
  const restaurantId = useRoleStore((s) => s.restaurantId);
  const userId = useAuthStore((s) => s.user?.id);
  const { data: calls } = useWaiterCalls(restaurantId ?? undefined);
  const update = useUpdateWaiterCall();

  return (
    <Screen scroll padded edges={['top']}>
      <Text variant="h1" color="ink">Table calls</Text>
      <Text variant="caption" color="smoke" style={{ marginBottom: spacing.lg }}>
        FIFO queue · refreshes every 4s
      </Text>

      <View style={{ gap: spacing.md }}>
        {calls?.length === 0 && (
          <Card padded>
            <View style={{ alignItems: 'center', padding: spacing.lg }}>
              <Ionicons name="hand-left-outline" size={42} color={colors.mist} />
              <Text variant="bodyBold" style={{ marginTop: spacing.md }}>
                Nobody needs you
              </Text>
              <Text variant="caption" color="smoke" align="center" style={{ marginTop: 4 }}>
                Diners can press "Call waiter" from their table — you'll see it pop up here.
              </Text>
            </View>
          </Card>
        )}
        {calls?.map((c) => {
          const isPending = c.status === 'PENDING';
          return (
            <Card key={c.id} padded style={{ borderColor: isPending ? colors.terracotta : colors.border, borderWidth: isPending ? 2 : 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                <View
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: radius.md,
                    backgroundColor: isPending ? colors.terracotta : colors.basilSoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text variant="h3" color={isPending ? 'ivory' : 'basil'}>
                    {c.tableName}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyBold">Table {c.tableName}</Text>
                  <Text variant="caption" color="smoke">
                    {relativeTime(c.createdAt)}
                    {c.reason ? ` · ${c.reason}` : ''}
                  </Text>
                </View>
                <Badge label={c.status} tone={isPending ? 'danger' : 'warning'} />
              </View>
              <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
                {isPending && (
                  <Button
                    label="On my way"
                    size="sm"
                    icon="walk"
                    onPress={() => update.mutate({ id: c.id, body: { status: 'ACKNOWLEDGED', acknowledgedBy: userId } })}
                    style={{ flex: 1 }}
                  />
                )}
                <Button
                  label="Resolved"
                  size="sm"
                  variant="secondary"
                  icon="checkmark"
                  onPress={() => update.mutate({ id: c.id, body: { status: 'RESOLVED' } })}
                  style={{ flex: 1 }}
                />
              </View>
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}
