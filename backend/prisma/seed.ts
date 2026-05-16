import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { ALL_ITEMS, CATEGORIES } from './seedData';

const prisma = new PrismaClient();

const COVER =
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&q=80&auto=format&fit=crop';
const LOGO =
  'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=400&q=80&auto=format&fit=crop';

async function main(): Promise<void> {
  // Restaurant
  const restaurant = await prisma.restaurant.upsert({
    where: { slug: 'restoai-demo' },
    update: { coverUrl: COVER, logoUrl: LOGO },
    create: {
      name: 'RestoAI Demo Bistro',
      slug: 'restoai-demo',
      description: 'A demo restaurant powered by RestoAI',
      logoUrl: LOGO,
      coverUrl: COVER,
      email: 'hello@restoai.demo',
      phone: '+1-555-0100',
      address: '123 Foodie Lane',
      city: 'Amman',
      country: 'JO',
      currency: 'JOD',
      timezone: 'Asia/Amman',
      taxRate: 16,
      serviceFee: 10,
    },
  });

  // Users
  const users = [
    { email: 'owner@restoai.demo', name: 'Demo Owner', role: 'OWNER' as const },
    { email: 'manager@restoai.demo', name: 'Sara Manager', role: 'MANAGER' as const },
    { email: 'waiter@restoai.demo', name: 'Omar Waiter', role: 'WAITER' as const },
    { email: 'chef@restoai.demo', name: 'Lina Chef', role: 'CHEF' as const },
  ];
  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role, isActive: true },
      create: {
        restaurantId: restaurant.id,
        name: u.name,
        email: u.email,
        passwordHash: await bcrypt.hash('password123', 10),
        role: u.role,
      },
    });
  }

  // Tables
  const tableData = [
    { name: 'T1', capacity: 2, location: 'Indoor' },
    { name: 'T2', capacity: 4, location: 'Indoor' },
    { name: 'T3', capacity: 4, location: 'Indoor' },
    { name: 'P1', capacity: 6, location: 'Patio' },
    { name: 'P2', capacity: 6, location: 'Patio' },
    { name: 'B1', capacity: 2, location: 'Bar' },
  ];
  for (const t of tableData) {
    await prisma.table.upsert({
      where: { restaurantId_name: { restaurantId: restaurant.id, name: t.name } },
      update: {},
      create: { ...t, restaurantId: restaurant.id },
    });
  }

  // Categories — upsert each
  const catMap = new Map<string, string>();
  for (const c of CATEGORIES) {
    const created = await prisma.menuCategory.upsert({
      where: { restaurantId_name: { restaurantId: restaurant.id, name: c.name } },
      update: { sortOrder: c.sortOrder, imageUrl: c.imageUrl, isActive: true },
      create: {
        restaurantId: restaurant.id,
        name: c.name,
        sortOrder: c.sortOrder,
        imageUrl: c.imageUrl,
      },
    });
    catMap.set(c.name, created.id);
  }

  // Menu items — upsert each by name within restaurant
  let created = 0;
  let updated = 0;
  for (const item of ALL_ITEMS) {
    const categoryId = catMap.get(item.category);
    if (!categoryId) continue;
    const existing = await prisma.menuItem.findFirst({
      where: { restaurantId: restaurant.id, name: item.name },
    });
    if (existing) {
      await prisma.menuItem.update({
        where: { id: existing.id },
        data: {
          categoryId,
          description: item.description,
          price: item.price,
          imageUrl: item.imageUrl,
          isVegetarian: !!item.isVegetarian,
          isVegan: !!item.isVegan,
          isGlutenFree: !!item.isGlutenFree,
          isSpicy: !!item.isSpicy,
          isFeatured: !!item.isFeatured,
          preparationTimeMin: item.preparationTimeMin,
          calories: item.calories,
          isAvailable: true,
        },
      });
      updated++;
    } else {
      await prisma.menuItem.create({
        data: {
          restaurantId: restaurant.id,
          categoryId,
          name: item.name,
          description: item.description,
          price: item.price,
          imageUrl: item.imageUrl,
          isVegetarian: !!item.isVegetarian,
          isVegan: !!item.isVegan,
          isGlutenFree: !!item.isGlutenFree,
          isSpicy: !!item.isSpicy,
          isFeatured: !!item.isFeatured,
          preparationTimeMin: item.preparationTimeMin,
          calories: item.calories,
        },
      });
      created++;
    }
  }

  // A vendor + a few ingredients (kept for inventory dashboard)
  const vendor = await prisma.vendor.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      restaurantId: restaurant.id,
      name: 'Fresh Farms Co.',
      contactPerson: 'Layla Hassan',
      email: 'sales@freshfarms.demo',
      phone: '+1-555-0199',
      rating: 4.5,
    },
  });
  const ingredients = [
    { name: 'Tomato', unit: 'GRAM' as const, costPerUnit: 0.005, stockQuantity: 5000 },
    { name: 'Mozzarella', unit: 'GRAM' as const, costPerUnit: 0.02, stockQuantity: 3000 },
    { name: 'Flour', unit: 'GRAM' as const, costPerUnit: 0.002, stockQuantity: 10000 },
    { name: 'Basil', unit: 'GRAM' as const, costPerUnit: 0.05, stockQuantity: 200, reorderLevel: 250 },
    { name: 'Olive Oil', unit: 'MILLILITER' as const, costPerUnit: 0.01, stockQuantity: 4000 },
    { name: 'Espresso Beans', unit: 'GRAM' as const, costPerUnit: 0.04, stockQuantity: 2000 },
  ];
  for (const i of ingredients) {
    await prisma.ingredient.upsert({
      where: { restaurantId_name: { restaurantId: restaurant.id, name: i.name } },
      update: {},
      create: { ...i, restaurantId: restaurant.id, vendorId: vendor.id },
    });
  }

  // Customer
  await prisma.customer.upsert({
    where: { restaurantId_phone: { restaurantId: restaurant.id, phone: '+962-79-0000000' } },
    update: {},
    create: {
      restaurantId: restaurant.id,
      name: 'Sara Customer',
      email: 'sara@example.com',
      phone: '+962-79-0000000',
      loyaltyPoints: 120,
    },
  });

  // eslint-disable-next-line no-console
  console.log('✓ Seed completed');
  console.log(`  Restaurant: ${restaurant.slug}`);
  console.log(`  Categories: ${CATEGORIES.length}`);
  console.log(`  Items: ${created} created, ${updated} updated (${ALL_ITEMS.length} total)`);
  console.log('  Login (password = password123):');
  console.log('    owner@restoai.demo (OWNER)');
  console.log('    manager@restoai.demo (MANAGER)');
  console.log('    waiter@restoai.demo (WAITER)');
  console.log('    chef@restoai.demo (CHEF)');
}

main()
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
