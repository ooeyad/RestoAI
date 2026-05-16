import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, View, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Screen, Text, Button, Chip } from '@/components';
import { colors, spacing, radius } from '@/theme';
import { useMenuItem, useRestaurant } from '@/api/queries';
import { useCartStore } from '@/store/cart';
import { useRoleStore } from '@/store/role';
import { formatCurrency } from '@/lib/format';

export default function ItemDetail() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const restaurantId = useRoleStore((s) => s.restaurantId);
  const { data: item } = useMenuItem(id);
  const { data: restaurant } = useRestaurant(restaurantId ?? undefined);
  const cart = useCartStore();
  const [qty, setQty] = useState(1);
  const [selectedMods, setSelectedMods] = useState<Set<string>>(new Set());

  if (!item) return <Screen><Text>Loading…</Text></Screen>;

  const modsTotal = (item.modifiers ?? [])
    .filter((m) => selectedMods.has(m.id))
    .reduce((s, m) => s + Number(m.priceDelta), 0);
  const lineTotal = (Number(item.price) + modsTotal) * qty;

  const addToCart = () => {
    cart.add({
      menuItem: item,
      quantity: qty,
      modifiers:
        item.modifiers
          ?.filter((m) => selectedMods.has(m.id))
          .map((m) => ({ name: m.name, priceDelta: Number(m.priceDelta) })) ?? [],
    });
    router.back();
  };

  return (
    <Screen padded={false} edges={[]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }}>
        <View style={{ height: 320, position: 'relative' }}>
          {item.imageUrl ? (
            <Image source={{ uri: item.imageUrl }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
          ) : (
            <LinearGradient
              colors={['#F4D6CD', '#FCE3C0']}
              style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ fontSize: 120 }}>{emojiFor(item.name)}</Text>
            </LinearGradient>
          )}
          <Pressable
            onPress={() => router.back()}
            style={{
              position: 'absolute',
              top: 50,
              left: 16,
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: colors.ivory,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="arrow-back" size={20} color={colors.ink} />
          </Pressable>
        </View>

        <View style={{ padding: spacing.lg }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.sm }}>
            {item.isVegetarian && <Chip label="Vegetarian" />}
            {item.isVegan && <Chip label="Vegan" />}
            {item.isGlutenFree && <Chip label="Gluten-free" />}
            {item.isSpicy && <Chip label="Spicy" />}
          </View>
          <Text variant="h1" color="ink">{item.name}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm, gap: spacing.lg }}>
            <Text variant="price" color="terracotta">
              {formatCurrency(item.price, restaurant?.currency)}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="time-outline" size={14} color={colors.smoke} />
              <Text variant="caption" color="smoke" style={{ marginLeft: 4 }}>
                {item.preparationTimeMin || 15} min
              </Text>
            </View>
            {item.calories && (
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="flame-outline" size={14} color={colors.smoke} />
                <Text variant="caption" color="smoke" style={{ marginLeft: 4 }}>
                  {item.calories} kcal
                </Text>
              </View>
            )}
          </View>

          <Text variant="body" color="charcoal" style={{ marginTop: spacing.lg }}>
            {item.description}
          </Text>

          {(item.modifiers?.length ?? 0) > 0 && (
            <>
              <Text variant="h3" style={{ marginTop: spacing.xl, marginBottom: spacing.sm }}>
                Customize
              </Text>
              <View style={{ gap: spacing.sm }}>
                {item.modifiers!.map((m) => {
                  const selected = selectedMods.has(m.id);
                  return (
                    <Pressable
                      key={m.id}
                      onPress={() => {
                        const next = new Set(selectedMods);
                        if (selected) next.delete(m.id);
                        else next.add(m.id);
                        setSelectedMods(next);
                      }}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        padding: spacing.md,
                        borderRadius: radius.md,
                        backgroundColor: selected ? colors.terracottaSoft : colors.ivory,
                        borderWidth: 1,
                        borderColor: selected ? colors.terracotta : colors.border,
                      }}
                    >
                      <Ionicons
                        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                        size={22}
                        color={selected ? colors.terracotta : colors.mist}
                      />
                      <Text variant="body" style={{ flex: 1, marginLeft: spacing.md }}>
                        {m.name}
                      </Text>
                      <Text variant="caption" color={Number(m.priceDelta) > 0 ? 'terracotta' : 'smoke'}>
                        {Number(m.priceDelta) > 0 ? '+' : ''}
                        {formatCurrency(m.priceDelta, restaurant?.currency)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}
        </View>
      </ScrollView>

      <View
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          padding: spacing.lg,
          backgroundColor: colors.ivory,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <Pressable
            onPress={() => setQty(Math.max(1, qty - 1))}
            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="remove" size={18} color={colors.charcoal} />
          </Pressable>
          <Text variant="bodyBold" style={{ minWidth: 20, textAlign: 'center' }}>{qty}</Text>
          <Pressable
            onPress={() => setQty(qty + 1)}
            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.terracotta, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="add" size={18} color={colors.ivory} />
          </Pressable>
        </View>
        <Button
          label={`Add — ${formatCurrency(lineTotal, restaurant?.currency)}`}
          size="lg"
          onPress={addToCart}
          style={{ flex: 1 }}
        />
      </View>
    </Screen>
  );
}

function emojiFor(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('pizza')) return '🍕';
  if (n.includes('burger')) return '🍔';
  if (n.includes('lemon')) return '🍋';
  if (n.includes('coffee')) return '☕';
  if (n.includes('salad')) return '🥗';
  return '🍽️';
}
