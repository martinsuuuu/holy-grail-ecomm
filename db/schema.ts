import { pgTable, text, boolean, integer, doublePrecision, timestamp } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { createId } from '@paralleldrive/cuid2';

export const users = pgTable('users', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  customerId: text('customer_id').unique(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  password: text('password').notNull(),
  role: text('role').notNull().default('CUSTOMER'),
  banned: boolean('banned').notNull().default(false),
  phone: text('phone'),
  address: text('address'),
  birthDate: text('birth_date'), // 'YYYY-MM-DD'
  emailVerified: timestamp('email_verified'), // null until the customer clicks the emailed link
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// One-time tokens for email verification and password reset. Only a SHA-256
// hash is stored, so a database leak can't be used to take over accounts.
export const emailTokens = pgTable('email_tokens', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  type: text('type').notNull(), // 'VERIFY' | 'RESET'
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const usersRelations = relations(users, ({ many }) => ({
  orders: many(orders),
  notifications: many(notifications),
  wishlistItems: many(wishlistItems),
}));

export const products = pgTable('products', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  name: text('name').notNull(),
  description: text('description'),
  price: doublePrecision('price').notNull(), // selling price: the discounted price when `srp` is set
  srp: doublePrecision('srp'), // suggested retail price; shown slashed when higher than `price`
  stock: integer('stock').notNull().default(0),
  reserved: integer('reserved').notNull().default(0),
  category: text('category'), // brand, e.g. 'Chanel'
  itemType: text('item_type'), // 'Bags' | 'Jewelries' | 'Watches' | 'Apparels'
  imageUrl: text('image_url'),
  type: text('type').notNull().default('ONHAND'), // 'ONHAND' | 'PASABUY'
  etaStart: timestamp('eta_start'),
  etaEnd: timestamp('eta_end'),
  // Inventory detail fields, sourced from the store's master inventory sheet.
  model: text('model'),
  subcategory: text('subcategory'), // e.g. 'Flap Bag', 'Tote Bag'
  color: text('color'),
  dimension: text('dimension'),
  size: text('size'),
  hardware: text('hardware'), // leather / hardware description
  stamp: text('stamp'), // serial / date code
  authenticated: boolean('authenticated').notNull().default(false), // Entrupy or equivalent
  costPrice: doublePrecision('cost_price'), // internal only — never expose via public API
  inclusions: text('inclusions'),
  condition: text('condition'), // e.g. 'Excellent'; left empty until staff fill it in
  sku: text('sku').unique(), // stable barcode identifier, e.g. 'HG-000123'
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const productsRelations = relations(products, ({ many }) => ({
  orderItems: many(orderItems),
  purchaseOrderItems: many(purchaseOrderItems),
  images: many(productImages),
}));

// Additional gallery photos for a product, beyond the single main
// `imageUrl`. Kept in their own table (rather than inline on `products`,
// like most other fields here) so the product list endpoint — fetched on
// every /shop page load — never has to carry this extra payload; only the
// single-product detail endpoint selects it.
export const productImages = pgTable('product_images', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  productId: text('product_id').notNull().references(() => products.id),
  url: text('url').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, { fields: [productImages.productId], references: [products.id] }),
}));

export const orders = pgTable('orders', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  userId: text('user_id').notNull().references(() => users.id),
  status: text('status').notNull().default('PENDING_DEPOSIT'),
  deliveryMethod: text('delivery_method').notNull(),
  depositProof: text('deposit_proof'),
  depositConfirmed: boolean('deposit_confirmed').notNull().default(false),
  reservationExpiry: timestamp('reservation_expiry').notNull(),
  totalAmount: doublePrecision('total_amount').notNull(),
  paymentMethodId: text('payment_method_id'),
  paymentMethodName: text('payment_method_name'),
  deliveryAddress: text('delivery_address'),
  // BDO Checkout orders: QR image the admin uploads for this specific order
  paymentQr: text('payment_qr'),
  // BDO Checkout orders: payment link the admin enters for this specific order
  paymentLink: text('payment_link'),
  // Courier tracking link, entered when the order is marked as shipped
  trackingUrl: text('tracking_url'),
  // Where the order came from: 'WEBSITE' | 'SALES_ORDER' | 'WALK_IN'
  source: text('source').notNull().default('WEBSITE'),
  shippedAt: timestamp('shipped_at'),
  promoCode: text('promo_code'),
  discountAmount: doublePrecision('discount_amount').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, { fields: [orders.userId], references: [users.id] }),
  items: many(orderItems),
  statusHistory: many(orderStatusHistory),
}));

// Audit trail of who was responsible for each step of an order's lifecycle
// (deposit confirmation, arrival confirmation, shipping, delivery, cancellation,
// manual creation). actorName/actorRole are snapshotted at the time of the
// event so the trail stays readable even if the account is later edited or
// removed — the admin orders panel reads straight off these columns rather
// than joining back to `users`.
export const orderStatusHistory = pgTable('order_status_history', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  orderId: text('order_id').notNull().references(() => orders.id),
  status: text('status').notNull(),
  note: text('note'),
  actorId: text('actor_id').references(() => users.id),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const orderStatusHistoryRelations = relations(orderStatusHistory, ({ one }) => ({
  order: one(orders, { fields: [orderStatusHistory.orderId], references: [orders.id] }),
}));

export const orderItems = pgTable('order_items', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  orderId: text('order_id').notNull().references(() => orders.id),
  productId: text('product_id').notNull().references(() => products.id),
  quantity: integer('quantity').notNull(),
  price: doublePrecision('price').notNull(),
});

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  product: one(products, { fields: [orderItems.productId], references: [products.id] }),
}));

export const purchaseOrders = pgTable('purchase_orders', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  supplier: text('supplier').notNull(),
  status: text('status').notNull().default('PENDING'),
  totalCost: doublePrecision('total_cost').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  receivedAt: timestamp('received_at'),
});

export const purchaseOrdersRelations = relations(purchaseOrders, ({ many }) => ({
  items: many(purchaseOrderItems),
}));

export const purchaseOrderItems = pgTable('purchase_order_items', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  purchaseOrderId: text('purchase_order_id').notNull().references(() => purchaseOrders.id),
  productId: text('product_id').notNull().references(() => products.id),
  quantity: integer('quantity').notNull(),
  unitCost: doublePrecision('unit_cost').notNull(),
});

export const purchaseOrderItemsRelations = relations(purchaseOrderItems, ({ one }) => ({
  purchaseOrder: one(purchaseOrders, { fields: [purchaseOrderItems.purchaseOrderId], references: [purchaseOrders.id] }),
  product: one(products, { fields: [purchaseOrderItems.productId], references: [products.id] }),
}));

export const expenses = pgTable('expenses', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  title: text('title').notNull(),
  category: text('category').notNull(),
  amount: doublePrecision('amount').notNull(),
  date: timestamp('date').notNull(),
  notes: text('notes'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const storeSettings = pgTable('store_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const paymentMethods = pgTable('payment_methods', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  type: text('type').notNull(), // 'GCASH' | 'BANK_TRANSFER'
  name: text('name').notNull(),
  accountName: text('account_name'),
  accountNumber: text('account_number'),
  qrCode: text('qr_code'),
  isActive: boolean('is_active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const categories = pgTable('categories', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  name: text('name').notNull().unique(),
  description: text('description'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// Product item types (Bags, Watches, Eyewear, ...) — admin-managed, same
// pattern as `categories` (brands). Kept to only the types actually in use
// rather than a long fixed preset list.
export const itemTypes = pgTable('item_types', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  name: text('name').notNull().unique(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const notifications = pgTable('notifications', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  userId: text('user_id').references(() => users.id),
  title: text('title').notNull(),
  message: text('message').notNull(),
  read: boolean('read').notNull().default(false),
  type: text('type').notNull().default('INFO'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, { fields: [notifications.userId], references: [users.id] }),
}));

// Phones that have allowed push notifications (one row per device token)
export const deviceTokens = pgTable('device_tokens', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  userId: text('user_id').notNull().references(() => users.id),
  token: text('token').notNull().unique(),
  platform: text('platform').notNull(), // 'ios' | 'android'
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const wishlistItems = pgTable('wishlist_items', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  userId: text('user_id').notNull().references(() => users.id),
  productId: text('product_id').notNull().references(() => products.id),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const wishlistItemsRelations = relations(wishlistItems, ({ one }) => ({
  user: one(users, { fields: [wishlistItems.userId], references: [users.id] }),
  product: one(products, { fields: [wishlistItems.productId], references: [products.id] }),
}));

export const promoCodes = pgTable('promo_codes', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  code: text('code').notNull().unique(),
  type: text('type').notNull().default('PERCENT'), // 'PERCENT' | 'FIXED'
  value: doublePrecision('value').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  expiresAt: timestamp('expires_at'),
  // JSON array of lowercased emails, e.g. '["a@x.com","b@x.com"]'. Null/empty
  // means anyone can use the code; otherwise only these accounts can.
  allowedEmails: text('allowed_emails'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// Private showroom viewing appointments — booked on an hourly basis. Guests
// don't need an account to book (userId is optional, like the Contact
// page), so name/email/phone are snapshotted directly on the row.
export const appointments = pgTable('appointments', {
  id: text('id').primaryKey().$defaultFn(() => createId()),
  userId: text('user_id').references(() => users.id),
  name: text('name').notNull(),
  email: text('email').notNull(),
  phone: text('phone'),
  date: text('date').notNull(), // 'YYYY-MM-DD'
  hour: integer('hour').notNull(), // 24h start hour of the 1-hour slot, e.g. 14 = 2–3pm
  notes: text('notes'),
  status: text('status').notNull().default('PENDING'), // 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED'
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const appointmentsRelations = relations(appointments, ({ one }) => ({
  user: one(users, { fields: [appointments.userId], references: [users.id] }),
}));
