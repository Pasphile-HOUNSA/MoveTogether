import apiClient from './api-client';
import type { TrajetPublic } from './reservation-service';

export interface FavoriteTrajet extends TrajetPublic {
  idfavorite: number;
  driver_firstname?: string;
  driver_lastname?: string;
}

export interface FavoriteDriver {
  idfavorite: number;
  driver_id: number;
  firstname: string;
  lastname: string;
  photoIdentite?: string | null;
}

export interface ReferralItem {
  idreferral: number;
  firstname?: string;
  lastname?: string;
  email?: string;
  code_used: string;
  statut: 'en_attente' | 'valide';
  reward_points: number;
  created_at: string;
}

export interface PromoCodeItem {
  idpromo: number;
  code: string;
  description?: string | null;
  discount_type: 'percent' | 'fixed';
  discount_value: number | string;
  min_amount: number | string;
  max_uses: number | null;
  uses_count: number;
  single_use_per_user: boolean;
  expires_at?: string | null;
  is_active: boolean;
}

export interface PromoValidation {
  success: boolean;
  code?: string;
  discountAmount?: number;
  finalAmount?: number;
  error?: string;
}

export interface LoyaltySummary {
  totalPoints: number;
  level: string;
  perk: string;
  nextLevel: string | null;
  pointsToNext: number;
  progressPercent: number;
  badges: Array<{ id: string; label: string; description: string; unlocked: boolean }>;
  history: Array<{
    idloyalty: number;
    points: number;
    action_type: string;
    description: string;
    created_at: string;
  }>;
}

function getErr(err: any, fallback: string) {
  return err?.data?.error || err?.message || fallback;
}

export async function getFavorites(): Promise<{
  success: boolean;
  trajets: FavoriteTrajet[];
  drivers: FavoriteDriver[];
}> {
  try {
    const res = await apiClient.get<{ trajets: FavoriteTrajet[]; drivers: FavoriteDriver[] }>(
      '/loyalty/favorites'
    );
    return { success: true, trajets: res.trajets || [], drivers: res.drivers || [] };
  } catch {
    return { success: false, trajets: [], drivers: [] };
  }
}

export async function toggleFavorite(
  targetType: 'trajet' | 'driver',
  targetId: number
): Promise<{ success: boolean; favorited?: boolean; error?: string }> {
  try {
    const res = await apiClient.post<{ favorited: boolean }>('/loyalty/favorites/toggle', {
      targetType,
      targetId,
    });
    return { success: true, favorited: res.favorited };
  } catch (err: any) {
    return { success: false, error: getErr(err, 'Erreur favori.') };
  }
}

export async function getReferralSummary(): Promise<{
  success: boolean;
  referralCode?: string;
  alreadyReferred?: boolean;
  referrals: ReferralItem[];
}> {
  try {
    const res = await apiClient.get<{
      referralCode: string;
      alreadyReferred: boolean;
      referrals: ReferralItem[];
    }>('/loyalty/referral');
    return {
      success: true,
      referralCode: res.referralCode,
      alreadyReferred: res.alreadyReferred,
      referrals: res.referrals || [],
    };
  } catch {
    return { success: false, referrals: [] };
  }
}

export async function applyReferralCode(
  code: string
): Promise<{ success: boolean; message?: string; error?: string }> {
  try {
    const res = await apiClient.post<{ message: string }>('/loyalty/referral/apply', { code });
    return { success: true, message: res.message };
  } catch (err: any) {
    return { success: false, error: getErr(err, 'Code invalide.') };
  }
}

export async function validatePromoCode(code: string, amount: number): Promise<PromoValidation> {
  try {
    const res = await apiClient.post<{
      code: string;
      discountAmount: number;
      finalAmount: number;
    }>('/loyalty/promo/validate', { code, amount });
    return {
      success: true,
      code: res.code,
      discountAmount: res.discountAmount,
      finalAmount: res.finalAmount,
    };
  } catch (err: any) {
    return { success: false, error: getErr(err, 'Code promo invalide.') };
  }
}

export async function listPromoCodes(): Promise<PromoCodeItem[]> {
  try {
    const res = await apiClient.get<{ promoCodes: PromoCodeItem[] }>('/loyalty/promo');
    return res.promoCodes || [];
  } catch {
    return [];
  }
}

export async function createPromoCode(payload: {
  code: string;
  description?: string;
  discount_type: 'percent' | 'fixed';
  discount_value: number;
  min_amount?: number;
  max_uses?: number | null;
  expires_at?: string | null;
}): Promise<{ success: boolean; error?: string }> {
  try {
    await apiClient.post('/loyalty/promo', payload);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: getErr(err, 'Erreur création code promo.') };
  }
}

export async function togglePromoStatus(idpromo: number): Promise<boolean> {
  try {
    await apiClient.patch(`/loyalty/promo/${idpromo}/toggle`);
    return true;
  } catch {
    return false;
  }
}

export async function getLoyaltySummary(): Promise<{
  success: boolean;
  data?: LoyaltySummary;
}> {
  try {
    const res = await apiClient.get<LoyaltySummary>('/loyalty/me');
    return { success: true, data: res };
  } catch {
    return { success: false };
  }
}