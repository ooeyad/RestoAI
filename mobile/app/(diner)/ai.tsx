import { View } from 'react-native';
import { Screen, Text, Chat } from '@/components';
import { colors, spacing } from '@/theme';

export default function DinerAi() {
  return (
    <Screen padded={false} edges={['top']} background={colors.cream}>
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm }}>
        <Text variant="caption" color="terracotta" style={{ letterSpacing: 1.5 }}>
          AI CHEF
        </Text>
        <Text variant="h1" color="ink">What are you craving?</Text>
      </View>
      <Chat
        persona="diner"
        accent={colors.terracotta}
        greeting="Hi! I'm the AI Chef. Tell me what you feel like and I'll find something good. I can also place an order for you — just say which table you're at."
        suggestions={[
          'Something light and vegetarian',
          'What\'s your most popular dish?',
          'Order a Margherita Pizza for table T2',
          'I\'m vegan, what can I have?',
        ]}
      />
    </Screen>
  );
}
