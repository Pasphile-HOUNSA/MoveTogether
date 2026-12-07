/**
 * Service Frontend Communication MoveTogether (Module 8)
 * - 8.1 Messagerie interne (conversations & messages en temps réel)
 * - 8.2 & 8.4 Centre de notifications & pastilles de compteur
 * - 8.3 Canaux et préférences de notification
 */

import apiClient, { API_BASE_URL, getStoredToken } from './api-client';

export type NotificationType =
  | 'reservation'
  | 'rappel'
  | 'annulation'
  | 'message'
  | 'avis'
  | 'document'
  | 'systeme';

export interface NotificationItem {
  idnotification: number;
  iduser: number;
  idtrajet?: number | null;
  idres?: number | null;
  type: NotificationType;
  titre?: string | null;
  message: string;
  lien?: string | null;
  lu: boolean;
  lu_le?: string | null;
  created_at: string;
}

export interface NotificationPreferences {
  idpref?: number;
  iduser?: number;
  canal_in_app: boolean;
  canal_email: boolean;
  canal_sms: boolean;
  canal_push: boolean;
  notif_reservation: boolean;
  notif_rappel: boolean;
  notif_annulation: boolean;
  notif_message: boolean;
  notif_avis: boolean;
  desabonne_tout: boolean;
}

export interface ConversationItem {
  idconversation: number;
  idtrajet: number;
  idpassager: number;
  idconducteur: number;
  dernier_message?: string | null;
  dernier_message_at?: string | null;
  lieu_depart: string;
  lieu_arrivee: string;
  datedepart: string;
  heuredepart: string;
  interlocuteur_id: number;
  interlocuteur_firstname?: string;
  interlocuteur_lastname?: string;
  interlocuteur_photo?: string | null;
  interlocuteur_role: 'conducteur' | 'passager';
  unread_count: number;
}

export interface MessageItem {
  idmessage: number;
  idconversation: number;
  expediteur_id: number;
  contenu: string;
  piece_jointe?: string | null;
  lu: boolean;
  lu_le?: string | null;
  created_at: string;
  expediteur_firstname?: string;
  expediteur_lastname?: string;
}

export interface UnreadCounts {
  unreadNotifications: number;
  unreadMessages: number;
  totalUnread: number;
}

function extractError(err: any, fallback: string): string {
  return err?.data?.error || err?.message || fallback;
}

// ─── 8.4 Centre de notifications ─────────────────────────────────────────────

export async function getNotifications(filters?: {
  lu?: boolean;
  type?: NotificationType;
}): Promise<{
  success: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  error?: string;
}> {
  try {
    const params: Record<string, string | boolean> = {};
    if (typeof filters?.lu === 'boolean') params.lu = filters.lu;
    if (filters?.type) params.type = filters.type;

    const res = await apiClient.get<{
      notifications: NotificationItem[];
      unreadCount: number;
    }>('/communication/notifications', params);

    return {
      success: true,
      notifications: res.notifications || [],
      unreadCount: res.unreadCount || 0,
    };
  } catch (err: any) {
    return {
      success: false,
      notifications: [],
      unreadCount: 0,
      error: extractError(err, 'Erreur lors du chargement des notifications.'),
    };
  }
}

export async function getUnreadCounts(): Promise<{
  success: boolean;
  counts: UnreadCounts;
}> {
  try {
    const res = await apiClient.get<UnreadCounts>('/communication/unread-counts');
    return {
      success: true,
      counts: {
        unreadNotifications: res.unreadNotifications || 0,
        unreadMessages: res.unreadMessages || 0,
        totalUnread: res.totalUnread || 0,
      },
    };
  } catch {
    return {
      success: false,
      counts: { unreadNotifications: 0, unreadMessages: 0, totalUnread: 0 },
    };
  }
}

export async function markNotificationRead(idnotification: number): Promise<boolean> {
  try {
    await apiClient.patch(`/communication/notifications/${idnotification}/read`);
    return true;
  } catch {
    return false;
  }
}

export async function markAllNotificationsRead(): Promise<boolean> {
  try {
    await apiClient.patch('/communication/notifications/read-all');
    return true;
  } catch {
    return false;
  }
}

export async function deleteNotification(idnotification: number): Promise<boolean> {
  try {
    await apiClient.delete(`/communication/notifications/${idnotification}`);
    return true;
  } catch {
    return false;
  }
}

// ─── 8.3 Canaux & Préférences ────────────────────────────────────────────────

export async function getNotificationPreferences(): Promise<{
  success: boolean;
  preferences?: NotificationPreferences;
  error?: string;
}> {
  try {
    const res = await apiClient.get<{ preferences: NotificationPreferences }>(
      '/communication/preferences'
    );
    return { success: true, preferences: res.preferences };
  } catch (err: any) {
    return {
      success: false,
      error: extractError(err, 'Impossible de charger vos préférences.'),
    };
  }
}

export async function updateNotificationPreferences(
  prefs: Partial<NotificationPreferences>
): Promise<{
  success: boolean;
  preferences?: NotificationPreferences;
  message?: string;
  error?: string;
}> {
  try {
    const res = await apiClient.put<{
      preferences: NotificationPreferences;
      message?: string;
    }>('/communication/preferences', prefs);
    return {
      success: true,
      preferences: res.preferences,
      message: res.message || 'Préférences enregistrées.',
    };
  } catch (err: any) {
    return {
      success: false,
      error: extractError(err, 'Erreur lors de la sauvegarde.'),
    };
  }
}

export async function unsubscribeAllNotifications(): Promise<{
  success: boolean;
  preferences?: NotificationPreferences;
  message?: string;
  error?: string;
}> {
  try {
    const res = await apiClient.post<{
      preferences: NotificationPreferences;
      message?: string;
    }>('/communication/preferences/unsubscribe');
    return { success: true, preferences: res.preferences, message: res.message };
  } catch (err: any) {
    return {
      success: false,
      error: extractError(err, 'Erreur lors du désabonnement.'),
    };
  }
}

// ─── 8.1 Messagerie interne ──────────────────────────────────────────────────

export async function getConversations(): Promise<{
  success: boolean;
  conversations: ConversationItem[];
  error?: string;
}> {
  try {
    const res = await apiClient.get<{ conversations: ConversationItem[] }>(
      '/communication/conversations'
    );
    return { success: true, conversations: res.conversations || [] };
  } catch (err: any) {
    return {
      success: false,
      conversations: [],
      error: extractError(err, 'Impossible de charger vos messages.'),
    };
  }
}

export async function openOrCreateConversation(
  idtrajet: number,
  idpassager?: number
): Promise<{
  success: boolean;
  conversation?: ConversationItem;
  error?: string;
}> {
  try {
    const res = await apiClient.post<{ conversation: ConversationItem }>(
      '/communication/conversations',
      { idtrajet, idpassager }
    );
    return { success: true, conversation: res.conversation };
  } catch (err: any) {
    return {
      success: false,
      error: extractError(err, "Impossible d'ouvrir la conversation."),
    };
  }
}

export async function getMessages(idconversation: number): Promise<{
  success: boolean;
  messages: MessageItem[];
  error?: string;
}> {
  try {
    const res = await apiClient.get<{ messages: MessageItem[] }>(
      `/communication/conversations/${idconversation}/messages`
    );
    return { success: true, messages: res.messages || [] };
  } catch (err: any) {
    return {
      success: false,
      messages: [],
      error: extractError(err, 'Impossible de charger les messages.'),
    };
  }
}

export async function sendMessage(
  idconversation: number,
  contenu: string
): Promise<{
  success: boolean;
  message?: MessageItem;
  error?: string;
}> {
  try {
    const res = await apiClient.post<{ message: MessageItem }>(
      `/communication/conversations/${idconversation}/messages`,
      { contenu }
    );
    return { success: true, message: res.message };
  } catch (err: any) {
    return {
      success: false,
      error: extractError(err, "Impossible d'envoyer le message."),
    };
  }
}

// ─── Flux Temps Réel (SSE) ───────────────────────────────────────────────────

export function subscribeToCommunicationStream(handlers: {
  onNotification?: (notif: NotificationItem) => void;
  onNewMessage?: (payload: { idconversation: number; message: MessageItem }) => void;
}): () => void {
  const token = getStoredToken();
  if (!token || typeof window === 'undefined' || typeof EventSource === 'undefined') {
    return () => {};
  }

  const url = `${API_BASE_URL}/communication/stream?token=${encodeURIComponent(token)}`;
  const source = new EventSource(url);

  source.addEventListener('notification', (event) => {
    try {
      const parsed = JSON.parse((event as MessageEvent).data);
      if (parsed?.notification) {
        handlers.onNotification?.(parsed.notification);
      }
    } catch {}
  });

  source.addEventListener('new_message', (event) => {
    try {
      const parsed = JSON.parse((event as MessageEvent).data);
      if (parsed?.message) {
        handlers.onNewMessage?.(parsed);
      }
    } catch {}
  });

  return () => {
    source.close();
  };
}
