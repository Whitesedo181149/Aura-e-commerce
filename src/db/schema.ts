// src/db/schema.ts
import { relations } from 'drizzle-orm';
import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default('Aura Member'),
  role: text('role').notNull().default('client'), // super_admin | stylist | atelier_manager | logistics_lead | client
  vipTier: text('vip_tier').notNull().default('Privé Gold'), // Privé Gold | Maison Noir | Standard
  phone: text('phone').notNull().default('+33 1 42 68 55 00'),
  address: text('address').notNull().default('14 Place Vendôme, 75001 Paris, France'),
  assignedStylist: text('assigned_stylist').notNull().default('Camille Laurent'),
  totalSpend: integer('total_spend').notNull().default(0),
  privateNotes: text('private_notes').notNull().default('Prefers private morning viewings and Colombian emerald provenance.'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  maison: text('maison').notNull(),
  category: text('category').notNull(), // HIGH JEWELRY | HAUTE COUTURE | LEATHER GOODS | HOROLOGY | AURA ARCHIVE
  collection: text('collection').notNull(), // Curated Exclusives | High Jewelry | Maison Archives | New Arrivals
  material: text('material').notNull(),
  price: integer('price').notNull(),
  stock: integer('stock').notNull().default(1),
  editionLabel: text('edition_label').notNull().default('Piece Unique'),
  badge: text('badge'), // NEW SEASON | ARCHIVE | null
  availability: text('availability').notNull().default('In Atelier'), // In Atelier | Made to Order | Private Vault
  certificateId: text('certificate_id').notNull().unique(),
  nfcHash: text('nfc_hash').notNull(),
  provenance: text('provenance').notNull(),
  artisanName: text('artisan_name').notNull(),
  originAtelier: text('origin_atelier').notNull(),
  craftingHours: integer('crafting_hours').notNull().default(140),
  description: text('description').notNull(),
  craftsmanshipDetails: text('craftsmanship_details').notNull(),
  sizingDetails: text('sizing_details').notNull(),
  deliveryDetails: text('delivery_details').notNull(),
  imageUrl: text('image_url').notNull(),
  galleryUrls: text('gallery_urls').notNull(), // JSON string[]
  featured: boolean('featured').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  userId: integer('user_id').references(() => users.id),
  clientName: text('client_name').notNull(),
  clientEmail: text('client_email').notNull(),
  clientPhone: text('client_phone').notNull(),
  deliveryAddress: text('delivery_address').notNull(),
  paymentMethod: text('payment_method').notNull(),
  paymentReference: text('payment_reference').notNull(),
  packagingOption: text('packaging_option').notNull(),
  waxSealNote: text('wax_seal_note').notNull().default(''),
  insuredCourier: text('insured_courier').notNull(),
  status: text('status').notNull().default('Order Verified'),
  totalAmount: integer('total_amount').notNull(),
  itemsJson: text('items_json').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const appointments = pgTable('appointments', {
  id: serial('id').primaryKey(),
  referenceCode: text('reference_code').notNull().unique(),
  userId: integer('user_id').references(() => users.id),
  clientName: text('client_name').notNull(),
  clientEmail: text('client_email').notNull(),
  clientPhone: text('client_phone').notNull(),
  salonType: text('salon_type').notNull(), // Virtual Video Salon | In-Person Boutique Viewing
  boutiqueLocation: text('boutique_location').notNull(),
  preferredDate: text('preferred_date').notNull(),
  preferredTime: text('preferred_time').notNull(),
  productName: text('product_name').notNull().default('General Winter Edit Private Viewing'),
  stylingNotes: text('styling_notes').notNull().default(''),
  assignedStylist: text('assigned_stylist').notNull().default('Camille Laurent'),
  status: text('status').notNull().default('Pending'), // Pending | Approved | Rescheduled | Completed
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const cmsSettings = pgTable('cms_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  heroEyebrow: text('hero_eyebrow').notNull(),
  heroHeadline: text('hero_headline').notNull(),
  heroSubtitle: text('hero_subtitle').notNull(),
  heroDescription: text('hero_description').notNull(),
  heroPrimaryCta: text('hero_primary_cta').notNull(),
  heroSecondaryCta: text('hero_secondary_cta').notNull(),
  featuredCollectionsJson: text('featured_collections_json').notNull(),
  announcementText: text('announcement_text').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorEmail: text('actor_email').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  targetResource: text('target_resource').notNull(),
  details: text('details').notNull(),
  ipDeviceTag: text('ip_device_tag').notNull(),
  status: text('status').notNull().default('VERIFIED'), // VERIFIED | DENIED | ELEVATED
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const adminConfig = pgTable('admin_config', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  valueHash: text('value_hash').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  orders: many(orders),
  appointments: many(appointments),
}));

export const ordersRelations = relations(orders, ({ one }) => ({
  client: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
}));

export const appointmentsRelations = relations(appointments, ({ one }) => ({
  client: one(users, {
    fields: [appointments.userId],
    references: [users.id],
  }),
}));
