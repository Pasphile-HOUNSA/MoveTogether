import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Head } from '@inertiajs/react';
import {
  Menu,
  ChevronRight,
  Bell,
  CheckCheck,
  Trash2,
  SlidersHorizontal,
  Mail,
  Smartphone,
  BellRing,
  MessageSquare,
  Calendar,
  Ticket,
  XCircle,
  Star,
  Loader2,
  CheckCircle2,
  AlertCircle,
  BellOff,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import Sidebar from '@/components/layout/Sidebar';
import MobileNav from '@/components/layout/MobileNav';
import { getStoredUser, type AuthUser } from '@/lib/auth-service';
import {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  getNotificationPreferences,
  updateNotificationPreferences,
  unsubscribeAllNotifications,
  subscribeToCommunicationStream,
  type NotificationItem,
  type NotificationPreferences,
  type NotificationType,
} from '@/lib/communication-service';

type MainTab = 'centre' | 'preferences';
type ReadFilter = 'all' | 'unread' | 'read';

function getTypeMeta(type: NotificationType) {
  switch (type) {
    case 'reservation':
      return {
        label: 'Réservation',
        icon: Ticket,
        tint: 'bg-blue-50 text-[#1D63ED] dark:bg-blue-950/60 dark:text-blue-300',
      };
    case 'rappel':
      return {
        label: 'Rappel',
        icon: Calendar,
        tint: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
      };
    case 'annulation':
      return {
        label: 'Annulation',
        icon: XCircle,
        tint: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300',
      };
    case 'message':
      return {
        label: 'Message',
        icon: MessageSquare,
        tint: 'bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-300',
      };
    case 'avis':
      return {
        label: 'Avis',
        icon: Star,
        tint: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300',
      };
    default:
      return {
        label: 'Système',
        icon: Bell,
        tint: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
      };
  }
}

export default function NotificationsPage() {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [user] = useState<AuthUser | null>(() => getStoredUser());

  const [mainTab, setMainTab] = useState<MainTab>('centre');
  const [readFilter, setReadFilter] = useState<ReadFilter>('all');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    const luParam = readFilter === 'all' ? undefined : readFilter === 'read';
    const res = await getNotifications({ lu: luParam });
    if (res.success) {
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    }
    setLoading(false);
  }, [readFilter]);

  const loadPreferences = useCallback(async () => {
    const res = await getNotificationPreferences();
    if (res.success && res.preferences) {
      setPrefs(res.preferences);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    loadPreferences();
  }, [loadPreferences]);

  // Temps réel (SSE) : ajoute immédiatement toute nouvelle notification reçue
  useEffect(() => {
    return subscribeToCommunicationStream({
      onNotification: (notif) => {
        setNotifications((prev) => [notif, ...prev]);
        setUnreadCount((c) => c + 1);
      },
    });
  }, []);

  const handleOpenNotification = async (notif: NotificationItem) => {
    if (!notif.lu) {
      await markNotificationRead(notif.idnotification);
      setNotifications((prev) =>
        prev.map((n) => (n.idnotification === notif.idnotification ? { ...n, lu: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    if (notif.lien) {
      navigate(notif.lien);
    }
  };

  const handleMarkAllRead = async () => {
    const ok = await markAllNotificationsRead();
    if (ok) {
      setNotifications((prev) => prev.map((n) => ({ ...n, lu: true })));
      setUnreadCount(0);
      setFeedback({ type: 'success', text: 'Toutes les notifications ont été marquées comme lues.' });
    }
  };

  const handleDelete = async (id: number) => {
    const target = notifications.find((n) => n.idnotification === id);
    const ok = await deleteNotification(id);
    if (ok) {
      setNotifications((prev) => prev.filter((n) => n.idnotification !== id));
      if (target && !target.lu) {
        setUnreadCount((c) => Math.max(0, c - 1));
      }
    }
  };

  const handleTogglePref = async (key: keyof NotificationPreferences, nextVal: boolean) => {
    if (!prefs) return;

    // Si activation des notifications Push navigateur, demander l'autorisation
    if (key === 'canal_push' && nextVal && typeof Notification !== 'undefined') {
      const perm = await Notification.requestPermission();
      if (perm === 'denied') {
        setFeedback({
          type: 'error',
          text: 'Les notifications navigateur sont bloquées. Autorisez-les dans les paramètres du navigateur.',
        });
        return;
      }
    }

    const updatedPayload: Partial<NotificationPreferences> = {
      [key]: nextVal,
      ...(key !== 'desabonne_tout' && nextVal ? { desabonne_tout: false } : {}),
    };

    setSavingPrefs(true);
    setFeedback(null);
    const res = await updateNotificationPreferences(updatedPayload);
    setSavingPrefs(false);

    if (res.success && res.preferences) {
      setPrefs(res.preferences);
      setFeedback({ type: 'success', text: 'Préférence mise à jour.' });
    } else {
      setFeedback({ type: 'error', text: res.error || 'Impossible de mettre à jour.' });
    }
  };

  const handleUnsubscribeAll = async () => {
    setSavingPrefs(true);
    const res = await unsubscribeAllNotifications();
    setSavingPrefs(false);
    if (res.success && res.preferences) {
      setPrefs(res.preferences);
      setFeedback({ type: 'success', text: 'Vous êtes désabonné des notifications.' });
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex font-sans pb-20 md:pb-0 overflow-x-hidden">
      <Head title="Notifications & Préférences - MoveTogether" />

      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        customUser={user}
      />

      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${
          sidebarCollapsed ? 'lg:pl-20' : 'lg:pl-72'
        }`}
      >
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/90 backdrop-blur-md px-4 sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-500">
              <Link to="/dashboard" className="hover:text-[#1D63ED]">
                Tableau de bord
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
              <span className="font-bold text-slate-900 dark:text-white">
                Notifications
              </span>
            </div>
          </div>

          {mainTab === 'centre' && unreadCount > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleMarkAllRead}
              className="rounded-xl text-xs font-bold gap-1.5"
            >
              <CheckCheck className="w-4 h-4 text-[#1D63ED]" />
              <span className="hidden sm:inline">Tout marquer comme lu</span>
            </Button>
          )}
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-4xl w-full mx-auto space-y-6">
          {/* Onglets principaux */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="inline-flex p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800 self-start">
              <button
                type="button"
                onClick={() => setMainTab('centre')}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                  mainTab === 'centre'
                    ? 'bg-white dark:bg-slate-900 text-[#1D63ED] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Bell className="w-3.5 h-3.5" />
                Notifications
                {unreadCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">
                    {unreadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setMainTab('preferences')}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                  mainTab === 'preferences'
                    ? 'bg-white dark:bg-slate-900 text-[#1D63ED] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Canaux & Préférences
              </button>
            </div>

            {mainTab === 'centre' && (
              <div className="flex items-center gap-2">
                {(
                  [
                    { id: 'all', label: 'Toutes' },
                    { id: 'unread', label: 'Non lues' },
                    { id: 'read', label: 'Lues' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setReadFilter(f.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                      readFilter === f.id
                        ? 'bg-[#1D63ED] border-[#1D63ED] text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-2xl flex items-center gap-2.5 text-xs font-semibold ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'bg-rose-50 border border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* ONGLET 1 : CENTRE DE NOTIFICATIONS (8.4) */}
          {mainTab === 'centre' ? (
            loading ? (
              <div className="py-16 flex justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-[#1D63ED]" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-10 text-center border border-slate-200/80 dark:border-slate-800 space-y-2">
                <Bell className="w-10 h-10 mx-auto text-slate-300" />
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  Aucune notification à afficher.
                </p>
                <p className="text-xs text-slate-500">
                  Vous serez averti ici pour vos réservations, messages et rappels de départ.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {notifications.map((notif) => {
                  const meta = getTypeMeta(notif.type);
                  const Icon = meta.icon;

                  return (
                    <div
                      key={notif.idnotification}
                      className={`rounded-2xl p-4 sm:p-5 border transition-all flex items-start justify-between gap-4 ${
                        notif.lu
                          ? 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800'
                          : 'bg-blue-50/40 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900 shadow-xs'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenNotification(notif)}
                        className="flex items-start gap-3.5 text-left flex-1 min-w-0 cursor-pointer"
                      >
                        <div className={`p-2.5 rounded-xl shrink-0 ${meta.tint}`}>
                          <Icon className="w-4 h-4" />
                        </div>

                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                              {notif.titre || meta.label}
                            </span>
                            {!notif.lu && (
                              <span className="px-2 py-0.5 rounded-full bg-[#1D63ED] text-white text-[10px] font-bold">
                                Nouveau
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            {notif.message}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {new Date(notif.created_at).toLocaleString('fr-FR')}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(notif.idnotification)}
                        title="Supprimer"
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            /* ONGLET 2 : CANAUX & PRÉFÉRENCES (8.3) */
            prefs && (
              <div className="space-y-6">
                {/* Canaux de réception */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200/80 dark:border-slate-800 space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Canaux de notification
                    </h2>
                    <p className="text-xs text-slate-500">
                      Choisissez comment MoveTogether peut vous contacter.
                    </p>
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {[
                      {
                        key: 'canal_in_app' as const,
                        title: 'Notifications dans l’application',
                        desc: 'Alertes en temps réel dans votre centre de notifications.',
                        icon: Bell,
                      },
                      {
                        key: 'canal_email' as const,
                        title: 'E-mail',
                        desc: 'Confirmations, annulations et rappels envoyés par e-mail.',
                        icon: Mail,
                      },
                      {
                        key: 'canal_sms' as const,
                        title: 'SMS',
                        desc: 'Alertes critiques sur votre téléphone mobile.',
                        icon: Smartphone,
                      },
                      {
                        key: 'canal_push' as const,
                        title: 'Notifications Push navigateur',
                        desc: 'Alertes instantanées même lorsque l’onglet est réduit.',
                        icon: BellRing,
                      },
                    ].map((channel) => {
                      const Icon = channel.icon;
                      const enabled = Boolean(prefs[channel.key]);
                      return (
                        <div
                          key={channel.key}
                          className="py-3.5 flex items-center justify-between gap-4"
                        >
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              <Icon className="w-4 h-4" />
                            </div>
                            <div>
                              <p className="text-sm font-bold text-slate-900 dark:text-white">
                                {channel.title}
                              </p>
                              <p className="text-xs text-slate-500">{channel.desc}</p>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={savingPrefs}
                            onClick={() => handleTogglePref(channel.key, !enabled)}
                            className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                              enabled ? 'bg-[#1D63ED]' : 'bg-slate-300 dark:bg-slate-700'
                            }`}
                          >
                            <div
                              className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                                enabled ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Types de notifications */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200/80 dark:border-slate-800 space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Préférences par type d’alerte
                    </h2>
                    <p className="text-xs text-slate-500">
                      Activez uniquement les catégories qui vous intéressent.
                    </p>
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {[
                      {
                        key: 'notif_reservation' as const,
                        title: 'Réservations & embarquement',
                        desc: 'Nouvelles demandes, acceptations et confirmations.',
                      },
                      {
                        key: 'notif_rappel' as const,
                        title: 'Rappels automatiques avant départ',
                        desc: 'Rappel envoyé 2 heures avant le début du trajet.',
                      },
                      {
                        key: 'notif_annulation' as const,
                        title: 'Annulations & refus',
                        desc: 'Modifications urgentes concernant un trajet réservé.',
                      },
                      {
                        key: 'notif_message' as const,
                        title: 'Messagerie interne',
                        desc: 'Notification lorsqu’un conducteur ou passager vous écrit.',
                      },
                      {
                        key: 'notif_avis' as const,
                        title: 'Relances d’avis après trajet',
                        desc: 'Invitation à noter votre trajet une fois terminé.',
                      },
                    ].map((item) => {
                      const enabled = Boolean(prefs[item.key]);
                      return (
                        <div
                          key={item.key}
                          className="py-3.5 flex items-center justify-between gap-4"
                        >
                          <div>
                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                              {item.title}
                            </p>
                            <p className="text-xs text-slate-500">{item.desc}</p>
                          </div>

                          <button
                            type="button"
                            disabled={savingPrefs}
                            onClick={() => handleTogglePref(item.key, !enabled)}
                            className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                              enabled ? 'bg-[#1D63ED]' : 'bg-slate-300 dark:bg-slate-700'
                            }`}
                          >
                            <div
                              className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                                enabled ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Désabonnement rapide */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-rose-200/80 dark:border-rose-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60">
                      <BellOff className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {prefs.desabonne_tout
                          ? 'Vous êtes actuellement désabonné'
                          : 'Se désabonner des alertes'}
                      </h3>
                      <p className="text-xs text-slate-500">
                        Désactive les notifications par e-mail, SMS, Push et In-App en un clic.
                      </p>
                    </div>
                  </div>

                  {prefs.desabonne_tout ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={savingPrefs}
                      onClick={() => handleTogglePref('desabonne_tout', false)}
                      className="rounded-xl text-xs font-bold text-[#1D63ED] border-blue-200 shrink-0"
                    >
                      Réactiver mes notifications
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={savingPrefs}
                      onClick={handleUnsubscribeAll}
                      className="rounded-xl text-xs font-bold text-rose-600 border-rose-200 hover:bg-rose-50 shrink-0"
                    >
                      Tout désactiver
                    </Button>
                  )}
                </div>
              </div>
            )
          )}
        </main>
      </div>

      <MobileNav />
    </div>
  );
}
