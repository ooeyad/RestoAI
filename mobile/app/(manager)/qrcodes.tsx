import { ScrollView, View } from 'react-native';
import { Screen, Text, Card } from '@/components';
import { spacing, colors, radius } from '@/theme';
import { useTables } from '@/api/queries';
import { useRoleStore } from '@/store/role';
import QRCode from 'react-native-qrcode-svg';

export default function ManagerQRCodes() {
  const restaurantId = useRoleStore((s) => s.restaurantId);
  const { data: tables } = useTables(restaurantId ?? undefined);

  return (
    <Screen padded edges={['top']} scroll>
      <Text variant="h1" color="ink">Table QR codes</Text>
      <Text variant="caption" color="smoke" style={{ marginBottom: spacing.lg }}>
        Print these and place one on each table. Diners scan during setup.
      </Text>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
        {tables
          ?.filter((t) => t.isActive)
          .map((t) => {
            const payload = JSON.stringify({
              restaurantId,
              tableId: t.id,
              tableName: t.name,
            });
            return (
              <Card key={t.id} padded style={{ width: '47%', alignItems: 'center' }}>
                <Text variant="h2" color="ink">{t.name}</Text>
                <Text variant="small" color="smoke" style={{ marginBottom: spacing.md }}>
                  Seats {t.capacity}
                </Text>
                <View
                  style={{
                    backgroundColor: colors.ivory,
                    padding: spacing.sm,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <QRCode value={payload} size={140} backgroundColor="white" color={colors.ink} />
                </View>
                <Text variant="small" color="mist" style={{ marginTop: spacing.sm }}>
                  {t.location ?? '—'}
                </Text>
              </Card>
            );
          })}
      </View>
    </Screen>
  );
}
