// src/types/aura.ts

export interface Product {
  id: number;
  slug: string;
  name: string;
  maison: string;
  category: 'HIGH JEWELRY' | 'HAUTE COUTURE' | 'LEATHER GOODS' | 'HOROLOGY' | 'AURA ARCHIVE' | string;
  collection: string;
  material: string;
  price: number;
  stock: number;
  editionLabel: string;
  badge: 'NEW SEASON' | 'ARCHIVE' | null | string;
  availability: string;
  certificateId: string;
  nfcHash: string;
  provenance: string;
  artisanName: string;
  originAtelier: string;
  craftingHours: number;
  description: string;
  craftsmanshipDetails: string;
  sizingDetails: string;
  deliveryDetails: string;
  imageUrl: string;
  gallery?: string[];
  galleryUrls?: string;
  featured: boolean;
  createdAt?: string;
}

export interface CmsSettings {
  heroEyebrow: string;
  heroHeadline: string;
  heroSubtitle: string;
  heroDescription: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  featuredCollections: string[];
  announcementText: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface MemberProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  role: string;
  vipTier: string;
  assignedStylist: string;
  totalSpend: number;
}

export interface MemberOrderSummary {
  orderNumber: string;
  status: string;
  totalAmount: number;
  createdAt: string;
  packagingOption: string;
}

export interface AdminOrder {
  id: number;
  orderNumber: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  deliveryAddress: string;
  paymentMethod: string;
  paymentReference: string;
  packagingOption: string;
  waxSealNote: string;
  insuredCourier: string;
  status: string;
  totalAmount: number;
  items: Array<{
    productId: number;
    name: string;
    maison: string;
    price: number;
    quantity: number;
    certificateId: string;
    imageUrl: string;
  }>;
  createdAt: string;
  isMasked?: boolean;
}

export interface AdminClient {
  id: number;
  displayName: string;
  email: string;
  vipTier: string;
  phone: string;
  address: string;
  assignedStylist: string;
  totalSpend: number;
  privateNotes: string;
  createdAt: string;
  isMasked?: boolean;
}

export interface AdminAppointment {
  id: number;
  referenceCode: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  salonType: string;
  boutiqueLocation: string;
  preferredDate: string;
  preferredTime: string;
  productName: string;
  stylingNotes: string;
  assignedStylist: string;
  status: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: number;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetResource: string;
  details: string;
  ipDeviceTag: string;
  status: string;
  createdAt: string;
}
