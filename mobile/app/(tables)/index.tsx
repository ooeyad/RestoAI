import { View } from 'react-native';
import { Screen, Text, Card, Badge } from '@/components';
import { colors, spacing, radius } from '@/theme';
import { useRoleStore } from '@/store/role';
import { useTables } from '@/api/queries';
import type { TableStatus } from '@/api/types';

const TONE: Record<TableStatus, 'success' | 'warning' | 'danger' | 'neutral' | 'brand'> = {
  AVAILABLE: 'success',
  OCCUPIED: 'brand',
  RESERVED: 'warning',
  CLEANING: 'neutral',
  OUT_OF_SERVICE: 'danger',
};

export default function TablesGrid() {
  const restaurantId = useRoleStore((s) => s.restaurantId);
  const { data: tables, refetch, isFetching } = useTables(restaurantId ?? undefined);

  return (
    <Screen scroll padded edges={['top']} refreshing={isFetching} onRefresh={refetch}>
      <Text variant="h1" color="ink">All tables</Text>
      <Text variant="caption" color="smoke" style={{ marginBottom: spacing.lg }}>
        Live status · auto-refresh every 10s
      </Text>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
        {tables?.map((t) => (
          <Card key={t.id} padded style={{ width: '47%', alignItems: 'center' }}>
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: radius.md,
                backgroundColor:
                  t.status === 'AVAILABLE'
                    ? colors.successSoft
                    : t.status === 'OCCUPIED'
                    ? colors.terracottaSoft
                    : t.status === 'RESERVED'
                    ? colors.saffronSoft
                    : colors.sand,
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: spacing.sm,
              }}
            >
              <Text variant="h2" color="ink">{t.name}</Text>
            </View>
            <Text variant="caption" color="smoke">Seats {t.capacity}</Text>
            {t.location && <Text variant="small" color="mist">{t.location}</Text>}
            <View style={{ marginTop: spacing.sm }}>
              <Badge label={t.status} tone={TONE[t.status]} />
            </View>
          </Card>
        ))}
      </View>
    </Screen>
  );
}
