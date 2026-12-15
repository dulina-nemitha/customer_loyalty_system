export type RewardType = 'item' | 'discount';
export type PlanTier = 'starter' | 'club';

export interface MerchantAccount {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

export interface Shop {
  id: string;
  ownerId?: string;
  slug: string;
  name: string;
  category: string;
  address: string;
  lat: number;
  lng: number;
  logoText: string;
  cardBg: string;
  cardAccent: string;
  cardText: string;
  stampIcon: 'coffee' | 'star' | 'scissors' | 'flame' | 'bag' | 'sparkle';
  stampsRequired: number;
  rewardType: RewardType;
  rewardTitle: string;
  walkByEnabled: boolean;
  walkByRadiusMeters: number;
  walkByMessage: string;
  nfcStandIncluded: boolean;
  plan: PlanTier;
  createdAt: string;
}

export interface MemberPass {
  id: string;
  shopId: string;
  serialNumber: string;
  authToken: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  stamps: number;
  rewardsEarned: number;
  rewardsRedeemed: number;
  lastStampAt?: string;
  lastPromoMessage?: string;
  appleDeviceTokens: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ActivityEvent {
  id: string;
  shopId: string;
  memberId?: string;
  type: 'join' | 'stamp' | 'redeem' | 'walkby_sim' | 'promo_push' | 'comeback_push';
  message: string;
  createdAt: string;
}

export interface Database {
  merchants: MerchantAccount[];
  shops: Shop[];
  members: MemberPass[];
  events: ActivityEvent[];
}
