import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Head } from '@inertiajs/react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Menu,
  ChevronRight,
  Ticket,
  Calendar,
  Clock,
  Users,
  MapPin,
  QrCode,
  XCircle,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Edit3,
  ShieldCheck,
  Car,
  Phone,
  UserCheck,
  MessageSquare,
  Heart,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import Sidebar from '@/components/layout/Sidebar';
import MobileNav from '@/components/layout/MobileNav';
import {
  getStoredUser,
  fetchCurrentUser,
  isDriver,
  isAdmin,
  type AuthUser,
} from '@/lib/auth-service';
import {
  getMyReservations,
  getDriverReservations,
  updateReservationPlaces,
  reviewReservation,
  cancelReservation,
  verifyBoardingCode,
  type ReservationItem,
  type ReservationStatus,
} from '@/lib/reservation-service';
import { openOrCreateConversation } from '@/lib/communication-service';
import { getFavorites, toggleFavorite } from '@/lib/loyalty-service';

type RoleTab = 'passenger' | 'driver';
type FilterTab = 'upcoming' | 'completed' | 'cancelled';

function getStatusBadge(statut: ReservationStatus) {
  switch (statut) {
    case 'confirmée':
      return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300';
    case 'en_attente':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
    case 'terminée':
      return 'bg-blue-100 text-[#1D63ED] dark:bg-blue-950/60 dark:text-blue-300';
    case 'refusée':
    case 'annulée':
      return 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300';
  }
}

function getStatusLabel(statut: ReservationStatus) {
  switch (statut) {
    case 'confirmée':
      return 'Confirmée';
    case 'en_attente':
      return 'En attente de validation';
    case 'terminée':
      return 'Embarqué / Terminée';
    case 'refusée':
      return 'Refusée';
    case 'annulée':
      return 'Annulée';
  }
}

export default function ReservationsPage() {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser());

  const canAccessDriverSpace = isDriver(user) || isAdmin(user);
  const [roleTab, setRoleTab] = useState<RoleTab>('passenger');
  const [filterTab, setFilterTab] = useState<FilterTab>('upcoming');

  const [myBookings, setMyBookings] = useState<ReservationItem[]>([]);
  const [driverBookings, setDriverBookings] = useState<ReservationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modal QR Code / Code d'embarquement (6.6)
  const [qrModalItem, setQrModalItem] = useState<ReservationItem | null>(null);

  // Modal Modification places (6.3)
  const [editModalItem, setEditModalItem] = useState<ReservationItem | null>(null);
  const [newPlaces, setNewPlaces] = useState(1);
  const [savingEdit, setSavingEdit] = useState(false);

  // Modal Annulation (6.3 & 6.7)
  const [cancelModalItem, setCancelModalItem] = useState<ReservationItem | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Vérification embarquement conducteur (6.6)
  const [boardingInputs, setBoardingInputs] = useState<Record<number, string>>({});
  const [verifyingId, setVerifyingId] = useState<number | null>(null);
  const [reviewingId, setReviewingId] = useState<number | null>(null);
  const [favoriteDriverIds, setFavoriteDriverIds] = useState<Set<number>>(new Set());
  const [togglingDriverId, setTogglingDriverId] = useState<number | null>(null);

  const loadAll = useCallback(async (driverAccess?: boolean) => {
    const canSeeDriver =
      driverAccess ?? (isDriver(getStoredUser()) || isAdmin(getStoredUser()));
    setLoading(true);
    const [pRes, favRes] = await Promise.all([getMyReservations(), getFavorites()]);
    if (pRes.success) setMyBookings(pRes.reservations);
    if (favRes.success) {
      setFavoriteDriverIds(new Set(favRes.drivers.map((d) => d.iduser)));
    }

    if (canSeeDriver) {
      const dRes = await getDriverReservations();
      if (dRes.success) setDriverBookings(dRes.reservations);
    } else {
      setDriverBookings([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchCurrentUser().then((res) => {
      if (res.success && res.user) {
        setUser(res.user);
        const driverAccess = isDriver(res.user) || isAdmin(res.user);
        if (!driverAccess) setRoleTab('passenger');
        loadAll(driverAccess);
      } else {
        loadAll();
      }
    });
  }, [loadAll]);

  const filterList = (list: ReservationItem[]) => {
    return list.filter((item) => {
      if (filterTab === 'upcoming') {
        return item.statut === 'en_attente' || item.statut === 'confirmée';
      }
      if (filterTab === 'completed') {
        return item.statut === 'terminée';
      }
      return item.statut === 'annulée' || item.statut === 'refusée';
    });
  };

  const activeList = filterList(roleTab === 'passenger' ? myBookings : driverBookings);

  // 14.1 : Ajouter / retirer un conducteur favori
  const handleToggleFavoriteDriver = async (driverId: number) => {
    setTogglingDriverId(driverId);
    const res = await toggleFavorite('driver', driverId);
    setTogglingDriverId(null);
    if (res.success) {
      setFavoriteDriverIds((prev) => {
        const next = new Set(prev);
        if (res.favorited) next.add(driverId);
        else next.delete(driverId);
        return next;
      });
      setFeedback({
        type: 'success',
        text: res.favorited
          ? 'Conducteur ajouté à vos favoris.'
          : 'Conducteur retiré de vos favoris.',
      });
    } else {
      setFeedback({ type: 'error', text: res.error || 'Impossible de mettre à jour le favori.' });
    }
  };

  // 6.3 : Sauvegarder modification places
  const handleSavePlaces = async () => {
    if (!editModalItem) return;
    setSavingEdit(true);
    const res = await updateReservationPlaces(editModalItem.idres, newPlaces);
    setSavingEdit(false);
    if (res.success) {
      setFeedback({ type: 'success', text: 'Nombre de places mis à jour.' });
      setEditModalItem(null);
      loadAll();
    } else {
      setFeedback({ type: 'error', text: res.error || 'Erreur lors de la modification.' });
    }
  };

  // 6.3 & 6.7 : Confirmer l'annulation
  const handleConfirmCancel = async () => {
    if (!cancelModalItem) return;
    setCancelling(true);
    const res = await cancelReservation(cancelModalItem.idres, cancelReason.trim() || undefined);
    setCancelling(false);
    if (res.success) {
      const policy = res.cancellationPolicy;
      const policyText = policy
        ? policy.freeCancellation
          ? 'Annulation gratuite effectuée.'
          : `Annulation tardive (${policy.penaltyPercent}% de pénalité, montant retenu : ${policy.penaltyAmount.toLocaleString('fr-FR')} FCFA).`
        : 'Réservation annulée.';
      setFeedback({ type: 'success', text: `${res.message} ${policyText}` });
      setCancelModalItem(null);
      setCancelReason('');
      loadAll();
    } else {
      setFeedback({ type: 'error', text: res.error || "Erreur lors de l'annulation." });
    }
  };

  // 6.5 : Accepter / Refuser côté conducteur
  const handleDriverReview = async (idres: number, action: 'accepter' | 'refuser') => {
    setReviewingId(idres);
    const res = await reviewReservation(idres, action);
    setReviewingId(null);
    if (res.success) {
      setFeedback({ type: 'success', text: res.message || 'Statut mis à jour.' });
      loadAll();
    } else {
      setFeedback({ type: 'error', text: res.error || 'Action impossible.' });
    }
  };

  // 6.6 : Valider le code d'embarquement côté conducteur
  const handleVerifyBoarding = async (idres: number) => {
    const code = (boardingInputs[idres] || '').trim();
    if (!code) return;
    setVerifyingId(idres);
    const res = await verifyBoardingCode(idres, code);
    setVerifyingId(null);
    if (res.success) {
      setFeedback({ type: 'success', text: res.message || 'Passager embarqué !' });
      setBoardingInputs((prev) => ({ ...prev, [idres]: '' }));
      loadAll();
    } else {
      setFeedback({ type: 'error', text: res.error || 'Code invalide.' });
    }
  };

  // 8.1 : Ouvrir une conversation avec le conducteur ou le passager
  const handleContact = async (item: ReservationItem) => {
    const passagerId = roleTab === 'driver' ? item.iduser : undefined;
    const res = await openOrCreateConversation(item.idtrajet, passagerId);
    if (res.success && res.conversation) {
      navigate(`/messages?conversation=${res.conversation.idconversation}`);
    } else {
      setFeedback({ type: 'error', text: res.error || "Impossible d'ouvrir la messagerie." });
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex font-sans pb-20 md:pb-0 overflow-x-hidden">
      <Head title="Mes Réservations - MoveTogether" />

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
        {/* Header */}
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
                Réservations
              </span>
            </div>
          </div>

          <Link to="/rides/search">
            <Button className="h-9 px-4 bg-[#1D63ED] hover:bg-[#1552C6] text-white text-xs font-bold rounded-xl">
              + Réserver un trajet
            </Button>
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-5xl w-full mx-auto space-y-6">
          {/* Sélecteur Passager / Conducteur (uniquement si l'utilisateur est conducteur ou admin) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            {canAccessDriverSpace ? (
              <div className="inline-flex p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800 self-start">
                <button
                  type="button"
                  onClick={() => setRoleTab('passenger')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    roleTab === 'passenger'
                      ? 'bg-white dark:bg-slate-900 text-[#1D63ED] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Mes réservations ({myBookings.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRoleTab('driver')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    roleTab === 'driver'
                      ? 'bg-white dark:bg-slate-900 text-[#1D63ED] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Espace Conducteur ({driverBookings.length})
                </button>
              </div>
            ) : (
              <div>
                <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Mes réservations ({myBookings.length})
                </h1>
                <p className="text-xs text-slate-500">
                  Consultez vos billets, codes d&apos;embarquement et annulations.
                </p>
              </div>
            )}

            {/* Sous-onglets statut (6.4) */}
            <div className="flex items-center gap-2 overflow-x-auto">
              {(
                [
                  { id: 'upcoming', label: 'À venir' },
                  { id: 'completed', label: 'Terminées' },
                  { id: 'cancelled', label: 'Annulées / Refusées' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors whitespace-nowrap cursor-pointer ${
                    filterTab === tab.id
                      ? 'bg-[#1D63ED] border-[#1D63ED] text-white'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {feedback && (
            <div
              className={`p-4 rounded-2xl flex items-center gap-3 text-xs sm:text-sm font-medium ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'bg-rose-50 border border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Liste */}
          {loading ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="w-8 h-8 animate-spin text-[#1D63ED]" />
            </div>
          ) : activeList.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-10 text-center border border-slate-200/80 dark:border-slate-800 space-y-3">
              <Ticket className="w-10 h-10 mx-auto text-slate-300" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                Aucune réservation dans cette catégorie.
              </p>
              {roleTab === 'passenger' && (
                <Link to="/rides/search" className="inline-block">
                  <Button variant="outline" size="sm" className="rounded-xl text-xs">
                    Rechercher un trajet
                  </Button>
                </Link>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {activeList.map((item) => {
                const isUpcoming = item.statut === 'en_attente' || item.statut === 'confirmée';

                return (
                  <div
                    key={item.idres}
                    className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4"
                  >
                    {/* Ligne haute : Trajet + Statut */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
                          <MapPin className="w-4 h-4 text-[#1D63ED] shrink-0" />
                          <span>{item.lieu_depart}</span>
                          <span className="text-slate-400">→</span>
                          <span>{item.lieu_arrivee}</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            {item.datedepart}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {String(item.heuredepart || '').slice(0, 5)}
                          </span>
                          <span className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
                            <Users className="w-3.5 h-3.5" />
                            {item.placesres} place(s)
                          </span>
                          <span className="font-black text-[#1D63ED]">
                            {Number(item.totalamount).toLocaleString('fr-FR')} FCFA
                          </span>
                        </div>
                      </div>

                      <span
                        className={`text-[11px] font-bold px-3 py-1 rounded-full ${getStatusBadge(
                          item.statut
                        )}`}
                      >
                        {getStatusLabel(item.statut)}
                      </span>
                    </div>

                    {/* Détails interlocuteur (Conducteur ou Passager) */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                      {roleTab === 'passenger' ? (
                        <div className="flex flex-wrap items-center gap-4">
                          <span className="flex items-center gap-1.5 font-semibold">
                            <Car className="w-3.5 h-3.5 text-slate-400" />
                            Conducteur : {item.driver_firstname} {item.driver_lastname} (
                            {item.car_mark} {item.car_model} • {item.registrationnumber})
                          </span>
                          {item.driver_id && (
                            <button
                              type="button"
                              onClick={() => handleToggleFavoriteDriver(item.driver_id!)}
                              disabled={togglingDriverId === item.driver_id}
                              title={
                                favoriteDriverIds.has(item.driver_id)
                                  ? 'Retirer des conducteurs favoris'
                                  : 'Ajouter aux conducteurs favoris'
                              }
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold transition-colors ${
                                favoriteDriverIds.has(item.driver_id)
                                  ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-600'
                                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600'
                              }`}
                            >
                              <Heart
                                className={`w-3 h-3 ${
                                  favoriteDriverIds.has(item.driver_id) ? 'fill-rose-500 text-rose-500' : ''
                                }`}
                              />
                              {favoriteDriverIds.has(item.driver_id) ? 'Favori' : 'Favori ?'}
                            </button>
                          )}
                          {item.driver_phone && (
                            <span className="flex items-center gap-1 text-emerald-600 font-bold">
                              <Phone className="w-3.5 h-3.5" />
                              {item.driver_phone}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-4">
                          <span className="font-semibold">
                            Passager : {item.passenger_firstname} {item.passenger_lastname}
                          </span>
                          {item.passenger_phone && (
                            <span className="flex items-center gap-1 text-emerald-600 font-bold">
                              <Phone className="w-3.5 h-3.5" />
                              {item.passenger_phone}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Actions PASSAGER */}
                      {roleTab === 'passenger' && isUpcoming && (
                        <div className="flex flex-wrap items-center gap-2">
                          {item.statut === 'confirmée' && item.code_embarquement && (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => setQrModalItem(item)}
                              className="h-8 px-3 rounded-xl bg-[#1D63ED] hover:bg-[#1552C6] text-white text-xs font-bold gap-1.5"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              Code & QR ({item.code_embarquement})
                            </Button>
                          )}

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleContact(item)}
                            className="h-8 px-3 rounded-xl text-xs font-semibold gap-1"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-[#1D63ED]" />
                            Contacter
                          </Button>

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setNewPlaces(item.placesres);
                              setEditModalItem(item);
                            }}
                            className="h-8 px-3 rounded-xl text-xs font-semibold gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Places
                          </Button>

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setCancelReason('');
                              setCancelModalItem(item);
                            }}
                            className="h-8 px-3 rounded-xl text-xs font-semibold text-rose-600 border-rose-200 hover:bg-rose-50 gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Annuler
                          </Button>
                        </div>
                      )}

                      {/* Actions CONDUCTEUR (6.5 Validation manuelle & 8.1 Contact) */}
                      {roleTab === 'driver' && isUpcoming && (
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleContact(item)}
                            className="h-8 px-3 rounded-xl text-xs font-semibold gap-1"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-[#1D63ED]" />
                            Contacter
                          </Button>
                          {item.statut === 'en_attente' && (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                disabled={reviewingId === item.idres}
                                onClick={() => handleDriverReview(item.idres, 'accepter')}
                                className="h-8 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                              >
                                {reviewingId === item.idres ? '...' : 'Accepter'}
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={reviewingId === item.idres}
                                onClick={() => handleDriverReview(item.idres, 'refuser')}
                                className="h-8 px-3 rounded-xl text-xs font-bold text-rose-600 border-rose-200 hover:bg-rose-50"
                              >
                                Refuser
                              </Button>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Zone CONDUCTEUR : Vérification code d'embarquement (6.6) */}
                    {roleTab === 'driver' && item.statut === 'confirmée' && (
                      <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                          <UserCheck className="w-4 h-4 text-[#1D63ED]" />
                          Validation à la montée (Code passager) :
                        </span>

                        <div className="flex items-center gap-2">
                          <Input
                            placeholder="Ex: MT-8F3K2A"
                            value={boardingInputs[item.idres] || ''}
                            onChange={(e) =>
                              setBoardingInputs((prev) => ({
                                ...prev,
                                [item.idres]: e.target.value.toUpperCase(),
                              }))
                            }
                            className="h-9 w-40 font-mono text-xs uppercase bg-white dark:bg-slate-900 rounded-xl"
                          />
                          <Button
                            type="button"
                            size="sm"
                            disabled={
                              verifyingId === item.idres ||
                              !(boardingInputs[item.idres] || '').trim()
                            }
                            onClick={() => handleVerifyBoarding(item.idres)}
                            className="h-9 px-4 rounded-xl bg-[#1D63ED] hover:bg-[#1552C6] text-white text-xs font-bold"
                          >
                            {verifyingId === item.idres ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              'Valider montée'
                            )}
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Motif si annulée/refusée */}
                    {(item.statut === 'annulée' || item.statut === 'refusée') &&
                      item.raisonannulation && (
                        <p className="text-[11px] text-rose-600 dark:text-rose-400">
                          Motif ({item.auteurannulation || 'Système'}) : {item.raisonannulation}
                        </p>
                      )}
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {/* MODAL 1 : CODE & QR CODE D'EMBARQUEMENT (6.6) */}
      <Dialog open={!!qrModalItem} onOpenChange={(o) => !o && setQrModalItem(null)}>
        <DialogContent className="sm:max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-6 text-center">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-center">
              Ticket d&apos;embarquement
            </DialogTitle>
            <DialogDescription className="text-xs text-center">
              {qrModalItem?.lieu_depart} → {qrModalItem?.lieu_arrivee}
            </DialogDescription>
          </DialogHeader>

          {qrModalItem?.code_embarquement && (
            <div className="py-4 flex flex-col items-center space-y-4">
              <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
                <QRCodeSVG
                  value={JSON.stringify({
                    idres: qrModalItem.idres,
                    code: qrModalItem.code_embarquement,
                  })}
                  size={170}
                />
              </div>

              <div>
                <p className="text-[11px] uppercase font-bold text-slate-400 tracking-wider">
                  Code unique
                </p>
                <p className="text-2xl font-mono font-black text-[#1D63ED] tracking-widest">
                  {qrModalItem.code_embarquement}
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              onClick={() => setQrModalItem(null)}
              className="w-full rounded-xl text-xs font-bold bg-[#1D63ED] text-white h-10"
            >
              Fermer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL 2 : MODIFIER LE NOMBRE DE PLACES (6.3) */}
      <Dialog open={!!editModalItem} onOpenChange={(o) => !o && setEditModalItem(null)}>
        <DialogContent className="sm:max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-black">Modifier les places</DialogTitle>
            <DialogDescription className="text-xs">
              Ajustez le nombre de places pour ce trajet.
            </DialogDescription>
          </DialogHeader>

          <div className="py-4 flex items-center justify-center gap-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setNewPlaces((p) => Math.max(1, p - 1))}
              disabled={newPlaces <= 1}
              className="h-10 w-10 p-0 rounded-xl font-bold"
            >
              -
            </Button>
            <span className="text-2xl font-black w-8 text-center">{newPlaces}</span>
            <Button
              type="button"
              variant="outline"
              onClick={() => setNewPlaces((p) => p + 1)}
              className="h-10 w-10 p-0 rounded-xl font-bold"
            >
              +
            </Button>
          </div>

          <DialogFooter className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditModalItem(null)}
              className="flex-1 rounded-xl text-xs h-10"
            >
              Annuler
            </Button>
            <Button
              type="button"
              onClick={handleSavePlaces}
              disabled={savingEdit}
              className="flex-1 rounded-xl text-xs font-bold bg-[#1D63ED] text-white h-10"
            >
              {savingEdit ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Enregistrer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL 3 : ANNULATION & POLITIQUE (6.3 & 6.7) */}
      <Dialog open={!!cancelModalItem} onOpenChange={(o) => !o && setCancelModalItem(null)}>
        <DialogContent className="sm:max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-rose-600">
              Annuler cette réservation ?
            </DialogTitle>
            <DialogDescription className="text-xs">
              Vos places seront immédiatement libérées pour d&apos;autres passagers.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Rappel politique :</strong> annulation gratuite jusqu&apos;à{' '}
                <strong>2h avant le départ</strong>. Moins de 2h avant le départ : pénalité de 50 %.
              </span>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cancelReason" className="text-xs font-semibold">
                Motif d&apos;annulation (optionnel)
              </Label>
              <Input
                id="cancelReason"
                placeholder="Ex: Changement de programme"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="h-10 rounded-xl text-xs"
              />
            </div>
          </div>

          <DialogFooter className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCancelModalItem(null)}
              className="flex-1 rounded-xl text-xs h-10"
            >
              Garder ma place
            </Button>
            <Button
              type="button"
              onClick={handleConfirmCancel}
              disabled={cancelling}
              className="flex-1 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white h-10"
            >
              {cancelling ? <Loader2 className="w-4 h-4 animate-spin" /> : "Confirmer l'annulation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <MobileNav />
    </div>
  );
}