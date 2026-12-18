import { ActiveProductSale } from './salePricingTypes';
import { BuyerProfileInfo } from './FavoritesProfilePage';

export interface CustomerUser {
  id: number;
  email: string;
  authProvider: string;
  fullName: string;
  phone: string;
  location: string;
  preferredPayment: 'cash' | 'financing' | 'installment';
  notes: string;
  createdAt: string;
  lastLoginAt: string;
}

export interface UserSearchHistoryItem {
  id: number;
  query: string;
  resultCount: number;
  searchedAt: string;
}

export interface SavedSearchItem {
  id: string;
  label: string;
  query: string;
  categoryKey: string;
  brand: string;
  transmission: string;
  createdAt: string;
}

export interface CustomerAuthResponse {
  authenticated: boolean;
  needsPasswordSetup?: boolean;
  pendingGoogleProfile?: {
    email: string;
    name: string;
  };
  csrfToken?: string;
  user?: CustomerUser;
  favorites?: string[];
  recentSearches?: UserSearchHistoryItem[];
  savedSearches?: SavedSearchItem[];
  error?: string;
}

export interface SearchSuggestionsResponse {
  authenticated: boolean;
  trending: string[];
  recentSearches: UserSearchHistoryItem[];
  savedSearches: SavedSearchItem[];
}

export interface RankedSearchProductItem {
  id: string;
  name: string;
  brand: string;
  price: string;
  originalPrice?: string;
  numericPrice?: number;
  activeSale?: ActiveProductSale | null;
  image: string;
  categoryKey: string;
  categoryBadge: string;
  transmissionType: string;
  engineSpec: string;
  powerSpec: string;
  isFavorited?: boolean;
  relevanceScore?: number;
}

export interface GuestMergePayload {
  guestFavoriteIds: string[];
  guestRecentSearches: string[];
  guestBuyerProfile: BuyerProfileInfo;
  guestId?: string;
}
