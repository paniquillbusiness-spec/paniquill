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
  role: 'user' | 'admin';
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
export interface Address { name: string; phone: string; line1: string; city: string; state: string; pincode: string }

export interface Order {
  id: string;
  items: OrderItem[];
  address: Address;
  totalPaise: number;
  status: 'pending' | 'paid' | 'shipped' | 'cancelled';
  createdAt: string;
  user?: { id: string; name: string; email: string } | null;
}

export interface ContactMessage {
  id: string; topic: string; name: string; email: string; phone: string | null; message: string; createdAt: string;
}
