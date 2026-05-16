import { View } from 'react-native';
import { Screen, Text, Chat } from '@/components';
import { colors, spacing } from '@/theme';

export default function Copilot() {
  return (
    <Screen padded={false} edges={['top']} background={colors.cream}>
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm }}>
        <Text variant="caption" color="info" style={{ letterSpacing: 1.5 }}>
          COPILOT
        </Text>
        <Text variant="h1" color="ink">Ask anything about ops.</Text>
      </View>
      <Chat
        persona="manager"
        accent={colors.info}
        greeting="I have access to today's orders, inventory, top items, and the live order pipeline. What would you like to know?"
        suggestions={[
          'How are we doing today?',
          'What are our top-selling items this week?',
          'Which ingredients are low on stock?',
          'How many active orders right now?',
        ]}
      />
    </Screen>
  );
}
