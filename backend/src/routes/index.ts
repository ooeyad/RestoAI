import { Router } from 'express';
import { buildCrudRouter } from '../controllers/crudFactory';
import { orderRouter } from '../controllers/orderController';
import { billRouter } from '../controllers/billController';
import { agentRouter } from '../agent/route';
import { authRouter } from './auth';
import { waiterCallRouter } from './waiterCalls';
import * as v from '../validators/schemas';

export const router: Router = Router();

// Restaurants
router.use(
  '/restaurants',
  buildCrudRouter({
    modelName: 'restaurant',
    createSchema: v.restaurantCreateSchema,
    updateSchema: v.restaurantUpdateSchema,
    searchFields: ['name', 'slug', 'city', 'country'],
    filterableFields: ['isActive', 'country', 'city'],
  }),
);

// Users / staff
router.use(
  '/users',
  buildCrudRouter({
    modelName: 'user',
    createSchema: v.userCreateSchema,
    updateSchema: v.userUpdateSchema,
    searchFields: ['name', 'email', 'phone'],
    filterableFields: ['restaurantId', 'role', 'isActive'],
  }),
);

// Customers
router.use(
  '/customers',
  buildCrudRouter({
    modelName: 'customer',
    createSchema: v.customerCreateSchema,
    updateSchema: v.customerUpdateSchema,
    searchFields: ['name', 'email', 'phone'],
    filterableFields: ['restaurantId'],
  }),
);

// Tables
router.use(
  '/tables',
  buildCrudRouter({
    modelName: 'table',
    createSchema: v.tableCreateSchema,
    updateSchema: v.tableUpdateSchema,
    searchFields: ['name', 'location'],
    filterableFields: ['restaurantId', 'status', 'isActive'],
    orderBy: { name: 'asc' },
  }),
);

// Vendors
router.use(
  '/vendors',
  buildCrudRouter({
    modelName: 'vendor',
    createSchema: v.vendorCreateSchema,
    updateSchema: v.vendorUpdateSchema,
    searchFields: ['name', 'contactPerson', 'email'],
    filterableFields: ['restaurantId', 'isActive'],
  }),
);

// Ingredients (store)
router.use(
  '/ingredients',
  buildCrudRouter({
    modelName: 'ingredient',
    createSchema: v.ingredientCreateSchema,
    updateSchema: v.ingredientUpdateSchema,
    searchFields: ['name', 'sku'],
    filterableFields: ['restaurantId', 'vendorId', 'isActive'],
    include: { vendor: true },
  }),
);

// Stock movements
router.use(
  '/stock-movements',
  buildCrudRouter({
    modelName: 'stockMovement',
    createSchema: v.stockMovementCreateSchema,
    updateSchema: v.stockMovementUpdateSchema,
    filterableFields: ['restaurantId', 'ingredientId', 'type'],
    include: { ingredient: true, vendor: true },
    orderBy: { occurredAt: 'desc' },
  }),
);

// Recipes
router.use(
  '/recipes',
  buildCrudRouter({
    modelName: 'recipe',
    createSchema: v.recipeCreateSchema,
    updateSchema: v.recipeUpdateSchema,
    searchFields: ['name', 'description'],
    filterableFields: ['restaurantId', 'isActive'],
    include: { ingredients: { include: { ingredient: true } } },
  }),
);

// Menu categories
router.use(
  '/menu-categories',
  buildCrudRouter({
    modelName: 'menuCategory',
    createSchema: v.menuCategoryCreateSchema,
    updateSchema: v.menuCategoryUpdateSchema,
    searchFields: ['name'],
    filterableFields: ['restaurantId', 'isActive'],
    orderBy: { sortOrder: 'asc' },
  }),
);

// Menu items
router.use(
  '/menu-items',
  buildCrudRouter({
    modelName: 'menuItem',
    createSchema: v.menuItemCreateSchema,
    updateSchema: v.menuItemUpdateSchema,
    searchFields: ['name', 'description'],
    filterableFields: ['restaurantId', 'categoryId', 'isAvailable', 'isFeatured', 'isVegetarian', 'isVegan'],
    include: { category: true, modifiers: true, recipe: true },
    orderBy: { sortOrder: 'asc' },
  }),
);

// Orders (specialized controller)
router.use('/orders', orderRouter);

// Bills (specialized controller, includes payments)
router.use('/bills', billRouter);

// AI Agent (Claude tool-calling)
router.use('/agent', agentRouter);

// Auth
router.use('/auth', authRouter);

// Waiter calls (in-memory queue)
router.use('/waiter-calls', waiterCallRouter);

// Index route
router.get('/', (_req, res) => {
  res.json({
    name: 'RestoAI API',
    version: '1.0.0',
    endpoints: [
      '/restaurants',
      '/users',
      '/customers',
      '/tables',
      '/vendors',
      '/ingredients',
      '/stock-movements',
      '/recipes',
      '/menu-categories',
      '/menu-items',
      '/orders',
      '/bills',
      '/bills/:id/payments',
      '/agent/chat',
      '/agent/stream',
      '/agent/tools',
      '/auth/login',
      '/auth/me',
      '/waiter-calls',
    ],
  });
});
