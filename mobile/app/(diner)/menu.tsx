import { useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { Screen, Text, Card, Chip } from '@/components';
import { spacing } from '@/theme';
import { useRoleStore } from '@/store/role';
import { useMenuCategories, useMenuItems, useRestaurant } from '@/api/queries';
import { useRouter } from 'expo-router';
import { useState, useEffect } from 'react';
import { formatCurrency } from '@/lib/format';

export default function MenuScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ categoryId?: string }>();
  const restaurantId = useRoleStore((s) => s.restaurantId);
  const { data: restaurant } = useRestaurant(restaurantId ?? undefined);
  const { data: categories } = useMenuCategories(restaurantId ?? undefined);
  const [selectedCat, setSelectedCat] = useState<string | undefined>(params.categoryId);
  const { data: items } = useMenuItems(restaurantId ?? undefined, { categoryId: selectedCat });

  useEffect(() => {
    if (params.categoryId) setSelectedCat(params.categoryId);
  }, [params.categoryId]);

  return (
    <Screen padded={false} edges={['top']}>
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.lg }}>
        <Text variant="h1" color="ink">Menu</Text>
      </View>
      <View style={{ height: 60 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.md, alignItems: 'center' }}
        >
          <Chip label="All" selected={!selectedCat} onPress={() => setSelectedCat(undefined)} />
          {categories?.map((c) => (
            <Chip
              key={c.id}
              label={c.name}
              selected={selectedCat === c.id}
              onPress={() => setSelectedCat(c.id)}
            />
          ))}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl }}>
        {items?.map((m) => (
          <Card
            key={m.id}
            onPress={() => router.push({ pathname: '/(diner)/item/[id]', params: { id: m.id } })}
            padded={false}
            style={{ flexDirection: 'row', overflow: 'hidden' }}
          >
            {m.imageUrl ? (
              <Image source={{ uri: m.imageUrl }} style={{ width: 96, height: 96 }} contentFit="cover" />
            ) : null}
            <View style={{ flex: 1, padding: spacing.md, justifyContent: 'space-between' }}>
              <View>
                <Text variant="bodyBold" color="ink">{m.name}</Text>
                <Text variant="caption" color="smoke" numberOfLines={2} style={{ marginTop: 2 }}>
                  {m.description}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', flex: 1 }}>
                  {m.isVegetarian && <Chip label="Veggie" />}
                  {m.isVegan && <Chip label="Vegan" />}
                  {m.isGlutenFree && <Chip label="GF" />}
                  {m.isSpicy && <Chip label="Spicy" />}
                </View>
                <Text variant="price" color="terracotta">
                  {formatCurrency(m.price, restaurant?.currency)}
                </Text>
              </View>
            </View>
          </Card>
        ))}
        {items?.length === 0 && (
          <Text variant="body" color="smoke" align="center" style={{ marginTop: spacing.xxl }}>
            No items in this category yet.
          </Text>
        )}
      </ScrollView>
    </Screen>
  );
}
