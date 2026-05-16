import { View } from 'react-native';
import { Screen, Text, Chat } from '@/components';
import { colors, spacing } from '@/theme';

export default function WaiterAi() {
  return (
    <Screen padded={false} edges={['top']} background={colors.cream}>
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm }}>
        <Text variant="caption" color="basil" style={{ letterSpacing: 1.5 }}>
          VOICE TO ORDER
        </Text>
        <Text variant="h1" color="ink">Speak the order.</Text>
      </View>
      <Chat
        persona="waiter"
        accent={colors.basil}
        greeting="Tap the mic and speak the order. I'll parse it into items and confirm before placing. Mention the table by name (e.g. T2) and I'll route it correctly."
        suggestions={[
          'Two margheritas and a lemonade for table T2',
          'Show me what\'s active in the kitchen',
          'What tables are free right now?',
        ]}
      />
    </Screen>
  );
}
