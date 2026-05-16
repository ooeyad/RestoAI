import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Screen, Text, Card, Chip, Button } from '@/components';
import { colors, spacing, radius, shadows } from '@/theme';
import { useRoleStore } from '@/store/role';
import {
  useCreateWaiterCall,
  useMenuCategories,
  useMenuItems,
  useRestaurant,
  useUpdateWaiterCall,
  useWaiterCalls,
} from '@/api/queries';
import { formatCurrency } from '@/lib/format';

export default function DinerHome() {
  const router = useRouter();
  const restaurantId = useRoleStore((s) => s.restaurantId);
  const tableId = useRoleStore((s) => s.tableId);
  const tableName = useRoleStore((s) => s.tableName);
  const { data: restaurant } = useRestaurant(restaurantId ?? undefined);
  const { data: categories } = useMenuCategories(restaurantId ?? undefined);
  const { data: featured } = useMenuItems(restaurantId ?? undefined, { isFeatured: true });
  const { data: ownCalls } = useWaiterCalls(restaurantId ?? undefined);
  const createCall = useCreateWaiterCall();
  const updateCall = useUpdateWaiterCall();

  // Smart session boundary state — handled by /(diner)/orders.tsx, but the
  // header still needs to know if a call is currently in flight to this table.
  const myActiveCall = ownCalls?.find(
    (c) => c.tableId === tableId && (c.status === 'PENDING' || c.status === 'ACKNOWLEDGED'),
  );

  // Long-press the logo to reveal the staff entry. Three rapid taps also work.
  const [tapCount, setTapCount] = useState(0);
  const onLogoTap = () => {
    const next = tapCount + 1;
    setTapCount(next);
    if (next >= 3) {
      setTapCount(0);
      router.push('/staff');
    } else {
      setTimeout(() => setTapCount((c) => Math.max(0, c - 1)), 1200);
    }
  };

  const callWaiter = () => {
    if (!restaurantId || !tableId) return;
    createCall.mutate({ restaurantId, tableId });
  };

  return (
    <Screen scroll padded={false} edges={['top']}>
      {/* Hero */}
      <LinearGradient
        colors={['#FBF6EE', '#F4D6CD']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.hero}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Pressable onLongPress={() => router.push('/staff')} onPress={onLogoTap} delayLongPress={650}>
              <Text variant="caption" color="terracotta" style={{ letterSpacing: 2 }}>
                RESTOAI
              </Text>
            </Pressable>
            <Text variant="display" color="ink" style={{ marginTop: spacing.sm }}>
              What are you{'\n'}craving today?
            </Text>
            <Text variant="body" color="smoke" style={{ marginTop: spacing.sm }}>
              {restaurant?.name ?? 'Loading…'}
            </Text>
          </View>
          {tableName && (
            <Pressable onPress={() => router.push('/setup')} style={styles.tableBadge}>
              <Ionicons name="location" size={12} color={colors.terracotta} />
              <Text variant="small" color="terracotta" style={{ marginLeft: 4 }}>
                Table {tableName}
              </Text>
              <Ionicons name="settings-outline" size={12} color={colors.terracotta} style={{ marginLeft: 6 }} />
            </Pressable>
          )}
        </View>

        {/* Call waiter row */}
        <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg }}>
          {myActiveCall ? (
            myActiveCall.status === 'ACKNOWLEDGED' ? (
              <Pressable
                onPress={() => updateCall.mutate({ id: myActiveCall.id, body: { status: 'RESOLVED' } })}
                style={[styles.callPill, { backgroundColor: colors.basil, flex: 1 }]}
              >
                <Ionicons name="checkmark" size={16} color={colors.ivory} />
                <Text variant="caption" color="ivory" style={{ marginLeft: 6 }}>
                  Waiter is here — tap when served
                </Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => updateCall.mutate({ id: myActiveCall.id, body: { status: 'CANCELLED' } })}
                style={[styles.callPill, { backgroundColor: colors.basilSoft, flex: 1 }]}
              >
                <Ionicons name="time-outline" size={16} color={colors.basil} />
                <Text variant="caption" color="basil" style={{ marginLeft: 6 }}>
                  Calling waiter…  (tap to cancel)
                </Text>
              </Pressable>
            )
          ) : (
            <Pressable onPress={callWaiter} disabled={!tableId || createCall.isPending} style={[styles.callPill, !tableId && { opacity: 0.5 }]}>
              <Ionicons name="hand-left" size={16} color={colors.terracotta} />
              <Text variant="caption" color="terracotta" style={{ marginLeft: 6 }}>
                Call waiter
              </Text>
            </Pressable>
          )}
          <Pressable onPress={() => router.push('/(diner)/ai')} style={[styles.callPill, { flex: 1 }]}>
            <Ionicons name="sparkles" size={16} color={colors.terracotta} />
            <Text variant="caption" color="terracotta" style={{ marginLeft: 6 }}>
              Ask AI chef
            </Text>
          </Pressable>
        </View>
      </LinearGradient>

      {/* Categories */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text variant="h2" color="ink">Categories</Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: spacing.lg }}
        >
          {categories?.map((c) => (
            <Card
              key={c.id}
              onPress={() => router.push({ pathname: '/(diner)/menu', params: { categoryId: c.id } })}
              style={styles.catCard}
              padded={false}
            >
              <View style={styles.catImageWrap}>
                {c.imageUrl ? (
                  <Image source={{ uri: c.imageUrl }} style={styles.catImage} contentFit="cover" />
                ) : (
                  <Text style={{ fontSize: 36 }}>{emojiFor(c.name)}</Text>
                )}
              </View>
              <Text variant="bodyBold" align="center" style={{ paddingVertical: spacing.md }}>
                {c.name}
              </Text>
            </Card>
          ))}
        </ScrollView>
      </View>

      {/* Featured */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text variant="h2" color="ink">Featured</Text>
          <Text variant="caption" color="terracotta" onPress={() => router.push('/(diner)/menu')}>
            See all
          </Text>
        </View>
        {null}
        <View style={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
          {featured?.map((m) => (
            <Card
              key={m.id}
              onPress={() => router.push({ pathname: '/(diner)/item/[id]', params: { id: m.id } })}
              padded={false}
              style={styles.itemCard}
            >
              {m.imageUrl ? (
                <Image source={{ uri: m.imageUrl }} style={styles.itemImage} contentFit="cover" />
              ) : (
                <LinearGradient colors={['#F4D6CD', '#FCE3C0']} style={styles.itemImage}>
                  <Text style={{ fontSize: 56 }}>{emojiFor(m.name)}</Text>
                </LinearGradient>
              )}
              <View style={{ flex: 1, padding: spacing.lg }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                  {m.isVegetarian && <Chip label="Veggie" />}
                  {m.isFeatured && <Chip label="Featured" selected />}
                </View>
                <Text variant="bodyBold" color="ink" numberOfLines={1}>
                  {m.name}
                </Text>
                <Text variant="caption" color="smoke" numberOfLines={2} style={{ marginTop: 2 }}>
                  {m.description}
                </Text>
                <View style={styles.itemFooter}>
                  <Text variant="price" color="terracotta">
                    {formatCurrency(m.price, restaurant?.currency)}
                  </Text>
                  <View style={styles.timeBadge}>
                    <Ionicons name="time-outline" size={12} color={colors.smoke} />
                    <Text variant="small" color="smoke" style={{ marginLeft: 4 }}>
                      {m.preparationTimeMin || 15}m
                    </Text>
                  </View>
                </View>
              </View>
            </Card>
          ))}
        </View>
      </View>

      {/* Staff entry — discreet, always visible. Pair with the hidden gesture
          (triple-tap or long-press the RESTOAI logo above) for production iPads. */}
      <Pressable
        onPress={() => router.push('/staff')}
        style={({ pressed }) => [
          {
            alignSelf: 'center',
            marginTop: spacing.xxl,
            marginBottom: spacing.lg,
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.sm,
            opacity: pressed ? 0.7 : 0.55,
            flexDirection: 'row',
            alignItems: 'center',
          },
        ]}
      >
        <Ionicons name="lock-closed-outline" size={12} color={colors.smoke} />
        <Text variant="small" color="smoke" style={{ marginLeft: 6 }}>
          Staff access →
        </Text>
      </Pressable>
    </Screen>
  );
}

function emojiFor(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('pizza')) return '🍕';
  if (n.includes('burger')) return '🍔';
  if (n.includes('lemon') || n.includes('drink')) return '🍋';
  if (n.includes('coffee')) return '☕';
  return '🍽️';
}

const styles = StyleSheet.create({
  hero: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xl,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  tableBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.ivory,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    ...shadows.sm,
  },
  callPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.ivory,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderRadius: radius.pill,
    ...shadows.sm,
  },
  section: { marginTop: spacing.xl },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  catCard: { width: 100, marginRight: spacing.md, overflow: 'hidden' },
  catImageWrap: { height: 80, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
  catImage: { width: '100%', height: '100%' },
  itemCard: { flexDirection: 'row', overflow: 'hidden', minHeight: 130 },
  itemImage: { width: 110, height: '100%', alignItems: 'center', justifyContent: 'center' },
  itemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  timeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.sand,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
});
