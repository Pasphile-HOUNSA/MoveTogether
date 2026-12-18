/**
 * Service Frontend des Réservations MoveTogether (Module 6)
 */

import apiClient from './api-client';

export type ReservationStatus =
  | 'en_attente'
  | 'confirmée'
  | 'refusée'
  | 'annulée'
  | 'terminée';

export interface CancellationPolicy {
  freeCancellation: boolean;
  penaltyPercent: number;
  penaltyAmount: number;
  refundAmount: number;
  hoursBeforeDeparture?: number;
}

export interface ReservationItem {
  idres: number;
  idtrajet: number;
  iduser: number;
  dateres: string;
  placesres: number;
  totalamount: number | string;
  statut: ReservationStatus;
  code_embarquement: string | null;
  embarque_le: string | null;
  dateannulation?: string | null;
  raisonannulation?: string | null;
  auteurannulation?: 'Passager' | 'Conducteur' | 'Administrateur' | null;
  // Champs joints depuis trajet, car, users
  datedepart?: string;
  heuredepart?: string;
  unit_price?: number | string;
  lieu_depart?: string;
  lieu_arrivee?: string;
  trajet_statut?: string;
  mode_validation?: 'automatique' | 'manuel';
  placesdispo?: number;
  car_mark?: string;
  car_model?: string;
  car_color?: string;
  registrationnumber?: string;
  driver_id?: number;
  driver_firstname?: string;
  driver_lastname?: string;
  driver_photo?: string | null;
  driver_phone?: string | null;
  passenger_firstname?: string;
  passenger_lastname?: string;
  passenger_photo?: string | null;
  passenger_phone?: string | null;
}

export interface TrajetPublic {
  idtrajet: number;
  idcar: number;
  datedepart: string;
  heuredepart: string;
  price: number | string;
  placesdispo: number;
  statut: string;
  lieu_depart: string;
  lieu_arrivee: string;
  mode_validation?: 'automatique' | 'manuel';
}

export interface ReservationResponse {
  success: boolean;
  message?: string;
  error?: string;
  code?: string;
  missingFields?: string[];
  reservation?: ReservationItem;
  cancellationPolicy?: CancellationPolicy;
}

function extractError(err: any, fallback: string): string {
  return err?.data?.error || err?.message || fallback;
}

/**
 * Récupère la liste des trajets disponibles (pour la recherche & réservation)
 */
export async function searchAvailableRides(filters?: {
  lieu_depart?: string;
  lieu_arrivee?: string;
  date?: string;
  max_price?: number;
}): Promise<{ success: boolean; data: TrajetPublic[]; error?: string }> {
  try {
    const res = await apiClient.get<{ data: TrajetPublic[] }>('/trajets', filters);
    return { success: true, data: res.data || [] };
  } catch (err: any) {
    return { success: false, data: [], error: extractError(err, 'Impossible de charger les trajets.') };
  }
}

/**
 * 6.1 & 6.2 : Créer une réservation
 */

export async function createReservation(
  idtrajet: number,
  placesres: number,
  promoCode?: string
): Promise<ReservationResponse> {
  try {
    const res = await apiClient.post<ReservationResponse>('/reservations', {
      idtrajet,
      placesres,
      ...(promoCode ? { promoCode } : {}),
    });
    return { success: true, message: res.message, reservation: res.reservation };
  } catch (err: any) {
    return {
      success: false,
      error: extractError(err, 'Erreur lors de la réservation.'),
      code: err?.data?.code,
      missingFields: err?.data?.missingFields,
    };
  }
}

/**
 * 6.4 : Récupérer mes réservations (côté passager)
 */
export async function getMyReservations(
  statut?: ReservationStatus
): Promise<{ success: boolean; reservations: ReservationItem[]; error?: string }> {
  try {
    const res = await apiClient.get<{ reservations: ReservationItem[] }>(
      '/reservations/me',
      statut ? { statut } : undefined
    );
    return { success: true, reservations: res.reservations || [] };
  } catch (err: any) {
    return { success: false, reservations: [], error: extractError(err, 'Erreur chargement réservations.') };
  }
}

/**
 * 6.4 & 6.5 : Récupérer les demandes de réservation reçues (côté conducteur)
 */
export async function getDriverReservations(
  idtrajet?: number
): Promise<{ success: boolean; reservations: ReservationItem[]; error?: string }> {
  try {
    const res = await apiClient.get<{ reservations: ReservationItem[] }>(
      '/reservations/driver',
      idtrajet ? { idtrajet } : undefined
    );
    return { success: true, reservations: res.reservations || [] };
  } catch (err: any) {
    return { success: false, reservations: [], error: extractError(err, 'Erreur chargement demandes.') };
  }
}

/**
 * 6.3 : Modifier le nombre de places d'une réservation
 */
export async function updateReservationPlaces(
  idres: number,
  placesres: number
): Promise<ReservationResponse> {
  try {
    const res = await apiClient.patch<ReservationResponse>(`/reservations/${idres}`, { placesres });
    return { success: true, reservation: res.reservation };
  } catch (err: any) {
    return { success: false, error: extractError(err, 'Erreur lors de la modification des places.') };
  }
}

/**
 * 6.5 : Accepter ou refuser une demande de réservation (conducteur)
 */
export async function reviewReservation(
  idres: number,
  action: 'accepter' | 'refuser',
  raison?: string
): Promise<ReservationResponse> {
  try {
    const res = await apiClient.patch<ReservationResponse>(`/reservations/${idres}/status`, {
      action,
      raison,
    });
    return { success: true, message: res.message, reservation: res.reservation };
  } catch (err: any) {
    return { success: false, error: extractError(err, 'Erreur lors de la validation.') };
  }
}

/**
 * 6.3 & 6.7 : Annuler une réservation
 */
export async function cancelReservation(
  idres: number,
  raison?: string
): Promise<ReservationResponse> {
  try {
    const res = await apiClient.post<ReservationResponse>(`/reservations/${idres}/cancel`, { raison });
    return {
      success: true,
      message: res.message,
      reservation: res.reservation,
      cancellationPolicy: res.cancellationPolicy,
    };
  } catch (err: any) {
    return { success: false, error: extractError(err, "Erreur lors de l'annulation.") };
  }
}

/**
 * 6.6 : Valider le code d'embarquement d'un passager (conducteur)
 */
export async function verifyBoardingCode(
  idres: number,
  code: string
): Promise<ReservationResponse> {
  try {
    const res = await apiClient.post<ReservationResponse>(`/reservations/${idres}/verify-boarding`, {
      code,
    });
    return { success: true, message: res.message, reservation: res.reservation };
  } catch (err: any) {
    return { success: false, error: extractError(err, 'Code invalide.') };
  }
}

