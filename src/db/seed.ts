// src/db/seed.ts
import { sql } from 'drizzle-orm';
import { getDb, isDatabaseConfigured } from './index.ts';
import { appointments, auditLogs, cmsSettings, orders, products, users } from './schema.ts';

declare global {
  var _auraSeedExecuted: boolean | undefined;
}

const INITIAL_PRODUCTS = [
  {
    slug: 'sac-vendome-niloticus-noir',
    name: 'Sac Vendôme Niloticus Noir',
    maison: 'Maison Aurelia Paris',
    category: 'LEATHER GOODS',
    collection: 'Curated Exclusives',
    material: 'Matte Niloticus Crocodile & 18k Champagne Gold',
    price: 42500,
    stock: 2,
    editionLabel: 'Numbered Edition of 5',
    badge: 'NEW SEASON',
    availability: 'In Atelier',
    certificateId: 'AURA-CERT-8841-VN',
    nfcHash: '0x9f3c7e1a84b26d05f4a19e2c8d3b7e4f1a2c6b90',
    provenance:
      'Hand-selected ethically certified Niloticus skin tanned in Lyon and saddle-stitched in Rue du Faubourg Saint-Honoré.',
    artisanName: 'Henri Delacroix',
    originAtelier: 'Paris — Faubourg Saint-Honoré',
    craftingHours: 96,
    description:
      'An architectural top-handle masterpiece sculpted from matte obsidian Niloticus crocodile leather and crowned with solid 18k brushed champagne gold clasp and padlock hardware.',
    craftsmanshipDetails:
      'Each panel is cut from a single symmetrical belly hide and hand-stitched using waxed linen thread with traditional two-needle Parisian saddle stitching (640 stitches per handle).',
    sizingDetails:
      'Dimensions: 30 cm W × 22 cm H × 12 cm D. Includes bespoke clochette, solid gold lock, and custom silk rain shield.',
    deliveryDetails:
      'Delivered via insured Malca-Amit armored white-glove courier in an Obsidian Velvet presentation trunk within 48 hours globally.',
    imageUrl: '/images/aura_bag_obsidian_croc_1796968914688.jpg',
    galleryUrls: JSON.stringify([
      '/images/aura_bag_obsidian_croc_1796968914688.jpg',
      '/images/aura_atelier_craftsmanship_1796968897980.jpg',
    ]),
    featured: true,
  },
  {
    slug: 'collier-imperatrice-muzo',
    name: 'Collier Impératrice Muzo',
    maison: 'Maison Valmont Joaillerie',
    category: 'HIGH JEWELRY',
    collection: 'High Jewelry',
    material: 'Platinum 950, 34.8ct Colombian Emeralds & D-IF Diamonds',
    price: 285000,
    stock: 1,
    editionLabel: 'Pièce Unique',
    badge: 'NEW SEASON',
    availability: 'Private Vault',
    certificateId: 'AURA-CERT-9024-EM',
    nfcHash: '0x4b8e2f6c19d07a53e1f4c8b2a6d9e0f3c7a1b5d2',
    provenance:
      'Certified unheated Muzo Colombian emeralds paired with Kimberley-certified D-Flawless pear-cut diamonds, crafted at Place Vendôme.',
    artisanName: 'Maître Laurent Moreau',
    originAtelier: 'Paris — 12 Place Vendôme',
    craftingHours: 640,
    description:
      'A cascading collar of extraordinary Colombian emeralds suspended from articulated platinum knife-edge links, centered by an 11.4-carat emerald-cut Muzo stone.',
    craftsmanshipDetails:
      'Over 640 hours of microscopic pavé setting and articulated link engineering ensure the collar drapes effortlessly like liquid silk along the collarbone.',
    sizingDetails:
      'Adjustable hidden platinum clasp from 38 cm to 41 cm. Complimentary in-salon fitting with our head gemologist.',
    deliveryDetails:
      'Personal armored courier hand-delivery with full Lloyd’s of London transit coverage and SSEF Gemological Dossier.',
    imageUrl: '/images/aura_jewelry_emerald_collar_1796968900661.jpg',
    galleryUrls: JSON.stringify([
      '/images/aura_jewelry_emerald_collar_1796968900661.jpg',
      '/images/aura_atelier_craftsmanship_1796968897980.jpg',
      '/images/aura_hero_palace_couture_1796968920836.jpg',
    ]),
    featured: true,
  },
  {
    slug: 'le-smoking-minuit-archive',
    name: 'Le Smoking Minuit Archive',
    maison: 'Atelier Saint-Clair',
    category: 'HAUTE COUTURE',
    collection: 'Maison Archives',
    material: 'Lyon Silk Velvet, Duchess Satin & Micro-Obsidian Jet Beads',
    price: 18400,
    stock: 3,
    editionLabel: 'Archive Edition No. 04',
    badge: 'ARCHIVE',
    availability: 'Made to Order',
    certificateId: 'AURA-CERT-7712-HC',
    nfcHash: '0x7c1d9a4e52f83b60d2e7a9c4f1b8e3d6a0c5f2e9',
    provenance:
      'Cut from archival 1978 house patterns in Lyon silk velvet, hand-embroidered by Maison Lesage artisans with 14,000 tonal jet micro-beads.',
    artisanName: 'Éléonore Vasseur',
    originAtelier: 'Paris — Avenue Montaigne',
    craftingHours: 210,
    description:
      'Razor-sharp Parisian evening tailoring realized in deep midnight silk velvet with hand-beaded duchess satin peak lapels and sculpted waist architecture.',
    craftsmanshipDetails:
      'Constructed on floating horsehair canvas with hand-padded lapels and hand-felled silk organza lining for weightless structure.',
    sizingDetails:
      'Tailored to private measurements (EU 34–54). Includes two complimentary virtual or Paris salon fittings.',
    deliveryDetails:
      'Delivered in a cedar-lined garment trunk via white-glove courier with complimentary pressing service.',
    imageUrl: '/images/aura_couture_velvet_tuxedo_1796968900797.jpg',
    galleryUrls: JSON.stringify([
      '/images/aura_couture_velvet_tuxedo_1796968900797.jpg',
      '/images/aura_hero_palace_couture_1796968920836.jpg',
    ]),
    featured: true,
  },
  {
    slug: 'chronometre-souverain-tourbillon',
    name: 'Chronomètre Souverain Tourbillon',
    maison: 'Horlogerie Genève 1884',
    category: 'HOROLOGY',
    collection: 'New Arrivals',
    material: '18k Champagne Gold, Hand-Beveled Bridges & Alligator Strap',
    price: 148000,
    stock: 2,
    editionLabel: 'Edition of 12 Pieces',
    badge: 'NEW SEASON',
    availability: 'In Atelier',
    certificateId: 'AURA-CERT-6519-HG',
    nfcHash: '0x2e6a4c9f81b35d70e3f2a8c1d4b9e6f0a5c8d3b7',
    provenance:
      'Geneva Seal certified Calibre HG-09 flying tourbillon assembled by a single master watchmaker from 298 hand-finished components.',
    artisanName: 'Sébastien Rochat',
    originAtelier: 'Geneva — Rue du Rhône',
    craftingHours: 480,
    description:
      'An openworked flying tourbillon timepiece sculpted from solid 18k champagne gold, revealing hand-anglage bridges and a 72-hour twin-barrel reserve.',
    craftsmanshipDetails:
      'Every interior angle is beveled by hand with gentian wood stems and diamond paste; black-polished titanium tourbillon cage weighs just 0.29 grams.',
    sizingDetails:
      '39.5 mm case diameter, 8.9 mm thickness. Custom alligator strap fitted precisely to wrist circumference.',
    deliveryDetails:
      'Hand-delivered in a lacquered Geneva presentation winder box with encrypted NFC provenance passport.',
    imageUrl: '/images/aura_watch_tourbillon_gold_1796968903378.jpg',
    galleryUrls: JSON.stringify([
      '/images/aura_watch_tourbillon_gold_1796968903378.jpg',
      '/images/aura_atelier_craftsmanship_1796968897980.jpg',
    ]),
    featured: true,
  },
  {
    slug: 'robe-palais-royal-brodee',
    name: 'Robe Palais Royal Brodée Or',
    maison: 'Atelier Saint-Clair',
    category: 'HAUTE COUTURE',
    collection: 'Curated Exclusives',
    material: 'Obsidian Silk Velvet & 24k Gold Bullion Threadwork',
    price: 64000,
    stock: 1,
    editionLabel: 'Runway Pièce Unique',
    badge: 'NEW SEASON',
    availability: 'Made to Order',
    certificateId: 'AURA-CERT-5308-PR',
    nfcHash: '0x8d4f1b7e63a92c40f5d8b1e2a7c4f9d0e6b3a8c1',
    provenance:
      'Signature look of The Winter Edit, featuring botanical gold bullion embroidery crafted across four weeks in our Paris couture salon.',
    artisanName: 'Éléonore Vasseur',
    originAtelier: 'Paris — Avenue Montaigne',
    craftingHours: 520,
    description:
      'Floor-length sculpted black silk velvet evening gown embroidered with baroque antique gold botanical motifs inspired by 18th-century Parisian salons.',
    craftsmanshipDetails:
      'Over 320 meters of real gold-wrapped silk thread applied via Luneville tambour embroidery over a structured internal corset.',
    sizingDetails: 'Bespoke couture creation crafted exclusively to client mannequin dimensions.',
    deliveryDetails:
      'Personal atelier courier delivery anywhere in Europe, North America, Middle East, or Asia.',
    imageUrl: '/images/aura_hero_palace_couture_1796968920836.jpg',
    galleryUrls: JSON.stringify([
      '/images/aura_hero_palace_couture_1796968920836.jpg',
      '/images/aura_couture_velvet_tuxedo_1796968900797.jpg',
    ]),
    featured: true,
  },
  {
    slug: 'bague-atelier-emeraude-royale',
    name: 'Bague Atelier Émeraude Royale',
    maison: 'Maison Valmont Joaillerie',
    category: 'AURA ARCHIVE',
    collection: 'Maison Archives',
    material: '18k Brushed Champagne Gold & 6.2ct Octagonal Emerald',
    price: 78500,
    stock: 1,
    editionLabel: 'Vault Archive 1994/2026',
    badge: 'ARCHIVE',
    availability: 'Private Vault',
    certificateId: 'AURA-CERT-4190-VA',
    nfcHash: '0x5a9e3c1b74d86f20c8a4e9b3f1d7c5a2e0b6f4d8',
    provenance:
      'Re-editioned from the 1994 Valmont Private Archive, hand-forged in solid 18k champagne gold around a natural oil-free octagonal emerald.',
    artisanName: 'Maître Laurent Moreau',
    originAtelier: 'Paris — 12 Place Vendôme',
    craftingHours: 185,
    description:
      'A museum-grade architectural solitaire ring showcasing a luminous 6.2-carat octagonal Colombian emerald held in hand-burnished champagne gold talons.',
    craftsmanshipDetails:
      'Hand-forged shank with satin interior finish and discreet engraved Aura Archive serial hallmark.',
    sizingDetails:
      'Complimentary bespoke resizing within 72 hours at our Paris, Geneva, London, or New York ateliers.',
    deliveryDetails:
      'Insured Ferrari Group armored delivery in a hand-numbered Obsidian Velvet coffret.',
    imageUrl: '/images/aura_atelier_craftsmanship_1796968897980.jpg',
    galleryUrls: JSON.stringify([
      '/images/aura_atelier_craftsmanship_1796968897980.jpg',
      '/images/aura_jewelry_emerald_collar_1796968900661.jpg',
    ]),
    featured: true,
  },
];

const INITIAL_VIP_CLIENTS = [
  {
    uid: 'vip-seed-claire-montgomery',
    email: 'claire.montgomery@montgomery-holdings.ch',
    displayName: 'Claire Montgomery',
    role: 'client',
    vipTier: 'Maison Noir',
    phone: '+41 22 819 4892',
    address: 'Rue du Lac 18, 1204 Geneva, Switzerland',
    assignedStylist: 'Camille Laurent',
    totalSpend: 468500,
    privateNotes:
      'Collects Place Vendôme high jewelry and archival couture. Prefers encrypted video previews prior to Geneva flight.',
  },
  {
    uid: 'vip-seed-alessandro-visconti',
    email: 'a.visconti@palazzovisconti.it',
    displayName: 'Alessandro Visconti',
    role: 'client',
    vipTier: 'Maison Noir',
    phone: '+39 02 7600 9124',
    address: 'Via Gesù 12, 20121 Milan, Italy',
    assignedStylist: 'Julien Marchand',
    totalSpend: 312000,
    privateNotes:
      'Avid haute horlogerie collector. Requests custom obsidian wax-seal presentation on all acquisitions.',
  },
  {
    uid: 'vip-seed-victoria-kensington',
    email: 'v.kensington@mayfair-estate.co.uk',
    displayName: 'Victoria Kensington',
    role: 'client',
    vipTier: 'Privé Gold',
    phone: '+44 20 7946 3318',
    address: '27 Grosvenor Square, Mayfair, London W1K 6LF',
    assignedStylist: 'Camille Laurent',
    totalSpend: 164200,
    privateNotes:
      'Interested in rare Niloticus crocodile leather editions and seasonal winter gala pieces.',
  },
  {
    uid: 'vip-seed-kenji-takahashi',
    email: 'k.takahashi@ginza-atelier.jp',
    displayName: 'Kenji Takahashi',
    role: 'client',
    vipTier: 'Privé Gold',
    phone: '+81 3 5555 7741',
    address: 'Minami-Aoyama 5-Chome, Minato-ku, Tokyo 107-0062',
    assignedStylist: 'Soraia Mendes',
    totalSpend: 198400,
    privateNotes:
      'Prefers direct armored dispatch to Tokyo private residence with English & Japanese provenance certificates.',
  },
];

export async function runSafeSeed(): Promise<{ ok: boolean; seeded: string[]; error?: string }> {
  if (global._auraSeedExecuted) {
    return { ok: true, seeded: [] };
  }

  if (!isDatabaseConfigured()) {
    console.error('[AURA Seed] Skipped: DATABASE_URL is not configured.');
    return { ok: false, seeded: [], error: 'DATABASE_URL is not configured.' };
  }

  const seeded: string[] = [];

  try {
    const db = getDb();

    const existingCms = await db.select({ count: sql<number>`count(*)` }).from(cmsSettings);
    if (Number(existingCms[0]?.count ?? 0) === 0) {
      await db.insert(cmsSettings).values({
        key: 'homepage_hero',
        heroEyebrow: 'AURA',
        heroHeadline: 'DEFINING EXTRAORDINARY',
        heroSubtitle: 'THE WINTER EDIT',
        heroDescription:
          "Bespoke collections from the world's most venerable luxury houses, curated exclusively for Aura members.",
        heroPrimaryCta: 'DISCOVER THE EDIT',
        heroSecondaryCta: 'EXPLORE PRIVATE SALON',
        featuredCollectionsJson: JSON.stringify([
          'Curated Exclusives',
          'High Jewelry',
          'Maison Archives',
          'New Arrivals',
        ]),
        announcementText: 'AURA PRIVÉ  •  BESPOKE GLOBAL CONCIERGE  •  WORLDWIDE ATELIER DELIVERY',
      });
      seeded.push('cms_settings');
    }

    const existingProducts = await db.select({ count: sql<number>`count(*)` }).from(products);
    if (Number(existingProducts[0]?.count ?? 0) === 0) {
      await db.insert(products).values(INITIAL_PRODUCTS);
      seeded.push('products');
    }

    const existingUsers = await db.select({ count: sql<number>`count(*)` }).from(users);
    if (Number(existingUsers[0]?.count ?? 0) === 0) {
      await db.insert(users).values(INITIAL_VIP_CLIENTS);
      seeded.push('users');
    }

    const existingOrders = await db.select({ count: sql<number>`count(*)` }).from(orders);
    if (Number(existingOrders[0]?.count ?? 0) === 0) {
      await db.insert(orders).values([
        {
          orderNumber: 'AUR-2026-4901',
          clientName: 'Claire Montgomery',
          clientEmail: 'claire.montgomery@montgomery-holdings.ch',
          clientPhone: '+41 22 819 4892',
          deliveryAddress: 'Rue du Lac 18, 1204 Geneva, Switzerland',
          paymentMethod: 'Private Bank Wire',
          paymentReference: 'WIRE-CH93-8821',
          packagingOption: 'Obsidian Velvet Box',
          waxSealNote: 'With timeless admiration — C.M.',
          insuredCourier: 'Malca-Amit White Glove',
          status: 'Quality Inspection',
          totalAmount: 285000,
          itemsJson: JSON.stringify([
            {
              productId: 2,
              name: 'Collier Impératrice Muzo',
              maison: 'Maison Valmont Joaillerie',
              price: 285000,
              quantity: 1,
              certificateId: 'AURA-CERT-9024-EM',
              imageUrl: '/images/aura_jewelry_emerald_collar_1796968900661.jpg',
            },
          ]),
        },
        {
          orderNumber: 'AUR-2026-4902',
          clientName: 'Alessandro Visconti',
          clientEmail: 'a.visconti@palazzovisconti.it',
          clientPhone: '+39 02 7600 9124',
          deliveryAddress: 'Via Gesù 12, 20121 Milan, Italy',
          paymentMethod: 'Centurion Concierge',
          paymentReference: 'AMEX-CENT-4410',
          packagingOption: 'Heritage Walnut Trunk',
          waxSealNote: 'Per la collezione privata di Milano.',
          insuredCourier: 'Ferrari Group Armored',
          status: 'Atelier Crafting',
          totalAmount: 148000,
          itemsJson: JSON.stringify([
            {
              productId: 4,
              name: 'Chronomètre Souverain Tourbillon',
              maison: 'Horlogerie Genève 1884',
              price: 148000,
              quantity: 1,
              certificateId: 'AURA-CERT-6519-HG',
              imageUrl: '/images/aura_watch_tourbillon_gold_1796968903378.jpg',
            },
          ]),
        },
        {
          orderNumber: 'AUR-2026-4903',
          clientName: 'Victoria Kensington',
          clientEmail: 'v.kensington@mayfair-estate.co.uk',
          clientPhone: '+44 20 7946 3318',
          deliveryAddress: '27 Grosvenor Square, Mayfair, London W1K 6LF',
          paymentMethod: 'Escrow Settlement',
          paymentReference: 'ESCR-LDN-9104',
          packagingOption: 'Obsidian Velvet Box',
          waxSealNote: 'Winter Gala Private Acquisition.',
          insuredCourier: 'Malca-Amit White Glove',
          status: 'Insured Dispatch',
          totalAmount: 60900,
          itemsJson: JSON.stringify([
            {
              productId: 1,
              name: 'Sac Vendôme Niloticus Noir',
              maison: 'Maison Aurelia Paris',
              price: 42500,
              quantity: 1,
              certificateId: 'AURA-CERT-8841-VN',
              imageUrl: '/images/aura_bag_obsidian_croc_1796968914688.jpg',
            },
            {
              productId: 3,
              name: 'Le Smoking Minuit Archive',
              maison: 'Atelier Saint-Clair',
              price: 18400,
              quantity: 1,
              certificateId: 'AURA-CERT-7712-HC',
              imageUrl: '/images/aura_couture_velvet_tuxedo_1796968900797.jpg',
            },
          ]),
        },
      ]);
      seeded.push('orders');
    }

    const existingAppts = await db.select({ count: sql<number>`count(*)` }).from(appointments);
    if (Number(existingAppts[0]?.count ?? 0) === 0) {
      await db.insert(appointments).values([
        {
          referenceCode: 'SLN-2026-811',
          clientName: 'Claire Montgomery',
          clientEmail: 'claire.montgomery@montgomery-holdings.ch',
          clientPhone: '+41 22 819 4892',
          salonType: 'In-Person Boutique Viewing',
          boutiqueLocation: 'Place Vendôme, Paris',
          preferredDate: '2026-12-18',
          preferredTime: '11:00 CET',
          productName: 'Collier Impératrice Muzo',
          stylingNotes: 'Requesting champagne service and private gemologist walkthrough.',
          assignedStylist: 'Camille Laurent',
          status: 'Approved',
        },
        {
          referenceCode: 'SLN-2026-812',
          clientName: 'Kenji Takahashi',
          clientEmail: 'k.takahashi@ginza-atelier.jp',
          clientPhone: '+81 3 5555 7741',
          salonType: 'Virtual Video Salon',
          boutiqueLocation: 'Private Encrypted Video',
          preferredDate: '2026-12-19',
          preferredTime: '16:30 CET',
          productName: 'Chronomètre Souverain Tourbillon',
          stylingNotes: 'Would like macro camera demonstration of tourbillon escapement.',
          assignedStylist: 'Julien Marchand',
          status: 'Pending',
        },
        {
          referenceCode: 'SLN-2026-813',
          clientName: 'Victoria Kensington',
          clientEmail: 'v.kensington@mayfair-estate.co.uk',
          clientPhone: '+44 20 7946 3318',
          salonType: 'In-Person Boutique Viewing',
          boutiqueLocation: 'Mayfair, London',
          preferredDate: '2026-12-21',
          preferredTime: '14:00 GMT',
          productName: 'Robe Palais Royal Brodée Or',
          stylingNotes: 'Preliminary couture measurements for January charity gala.',
          assignedStylist: 'Camille Laurent',
          status: 'Pending',
        },
      ]);
      seeded.push('appointments');
    }

    const existingAudits = await db.select({ count: sql<number>`count(*)` }).from(auditLogs);
    if (Number(existingAudits[0]?.count ?? 0) === 0) {
      await db.insert(auditLogs).values([
        {
          actorEmail: 'system@aura-luxury.com',
          actorRole: 'super_admin',
          action: 'VAULT_CATALOG_INITIALIZED',
          targetResource: '/api/storefront',
          details:
            'Initialized 6 certified Winter Edit & Maison Archive pieces with NFC provenance hashes.',
          ipDeviceTag: '10.42.0.1 · Paris Vault Core',
          status: 'VERIFIED',
        },
        {
          actorEmail: 'camille.laurent@aura-luxury.com',
          actorRole: 'stylist',
          action: 'SALON_APPOINTMENT_APPROVED',
          targetResource: '/api/admin/appointments/SLN-2026-811',
          details: 'Confirmed Place Vendôme private viewing for Claire Montgomery.',
          ipDeviceTag: '10.42.1.14 · Salon iPad Pro',
          status: 'VERIFIED',
        },
        {
          actorEmail: 'logistics@aura-luxury.com',
          actorRole: 'logistics_lead',
          action: 'ARMORED_DISPATCH_SCHEDULED',
          targetResource: '/api/admin/orders/AUR-2026-4903',
          details: 'Assigned Malca-Amit insured dispatch manifest for order AUR-2026-4903.',
          ipDeviceTag: '10.42.2.88 · Logistics Terminal',
          status: 'VERIFIED',
        },
      ]);
      seeded.push('audit_logs');
    }

    global._auraSeedExecuted = true;
    return { ok: true, seeded };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown seed error';
    console.error('[AURA Seed] Non-fatal seed error:', message);
    return { ok: false, seeded, error: message };
  }
}
