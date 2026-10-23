export interface Access {
  status: 'trial' | 'active' | 'expired';
  hasHubAccess: boolean;
  daysLeft: number;
  trialEndsAt: string;
  planActiveUntil: string | null;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'user' | 'admin' | 'therapist' | 'staff';
  /** Staff only: full, orders, content or support. */
  staffRole?: 'full' | 'orders' | 'content' | 'support' | null;
  twoFactor?: boolean;
  access: Access;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  pricePaise: number;
  mrpPaise: number;
  stock: number;
  images: string[];
  active: boolean;
}

export interface OrderItem { productId: string; name: string; qty: number; unitPaise: number }
export interface Address { name: string; phone: string; line1: string; city: string; state: string; pincode: string; country?: string }
export interface GiftOptions { message: string; recipient: Address | null; hidePrices: boolean }

export interface Order {
  id: string;
  items: OrderItem[];
  address: Address;
  gift?: GiftOptions | null;
  totalPaise: number;
  subtotalPaise?: number; discountPaise?: number; gstPaise?: number; couponCode?: string | null;
  carrier?: string | null; trackingId?: string | null;
  status: 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled';
  refundedPaise?: number;
  createdAt: string;
  user?: { id: string; name: string; email: string } | null;
}

export interface ContactMessage {
  id: string; topic: string; name: string; email: string; phone: string | null; message: string; createdAt: string;
}

export interface Therapist {
  id: string; name: string; slug: string; photoUrl: string | null; photoAlt: string | null; credentials: string;
  yearsExperience: number | null; expertise: string[]; languages: string[]; sessionMode: string;
  feePaise: number | null; sessionMinutes: number | null; shortBio: string; fullBio: string; qualifications: string;
  active: boolean; sortOrder: number; discoveryEnabled: boolean; userId?: string | null; meetingLink?: string | null;
}

export interface BlogCard {
  id: string; title: string; slug: string; category: string; coverImage: string | null; coverAlt: string | null;
  excerpt: string; publishedAt: string | null; readMinutes: number; authorName: string;
}
export interface BlogPostFull extends BlogCard { bodyHtml: string; seoTitle: string | null; seoDescription: string | null }
export interface BlogList { items: BlogCard[]; total: number; page: number; pages: number }

export interface SlotDay { date: string; times: { time: string; startsAt: string }[] }
export interface SlotsResponse { days: SlotDay[]; sessionMinutes: number; feePaise: number | null; discoveryEnabled: boolean; timezone: string }
export interface BookingView {
  id: string; type: 'session' | 'discovery'; status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
  startsAt: string; endsAt: string; amountPaise: number; refundedPaise: number;
  therapist: { id: string; name: string; slug: string; photoUrl: string | null };
  meetingLink: string | null; canCancel: boolean; freeCancel: boolean; canReschedule: boolean;
}

