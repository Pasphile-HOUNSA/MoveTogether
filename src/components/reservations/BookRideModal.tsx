import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  MapPin,
  Calendar,
  Clock,
  Users,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Ticket,
  Tag,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  createReservation,
  type TrajetPublic,
  type ReservationItem,
} from '@/lib/reservation-service';
import { getStoredUser, isAuthenticated, isProfileComplete } from '@/lib/auth-service';
import { validatePromoCode } from '@/lib/loyalty-service';

interface BookRideModalProps {
  trajet: TrajetPublic | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBooked?: (reservation: ReservationItem) => void;
}

export default function BookRideModal({
  trajet,
  open,
  onOpenChange,
  onBooked,
}: BookRideModalProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [places, setPlaces] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [confirmedReservation, setConfirmedReservation] = useState<ReservationItem | null>(null);
  const [successMessage, setSuccessMessage] = useState('');

  // 14.3 Code promo
  const [promoInput, setPromoInput] = useState('');
  const [applyingPromo, setApplyingPromo] = useState(false);
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discount: number } | null>(null);
  const [promoMsg, setPromoMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (open) {
      setPlaces(1);
      setError('');
      setNeedsOnboarding(isAuthenticated() && !isProfileComplete(getStoredUser()));
      setConfirmedReservation(null);
      setSuccessMessage('');
      setPromoInput('');
      setAppliedPromo(null);
      setPromoMsg(null);
    }
  }, [open, trajet?.idtrajet]);

  if (!trajet) return null;

  const maxPlaces = Math.max(1, trajet.placesdispo);
  const unitPrice = Number(trajet.price) || 0;
  const totalAmount = unitPrice * places;
  const finalTotal = appliedPromo ? Math.max(0, totalAmount - appliedPromo.discount) : totalAmount;
  const isManual = trajet.mode_validation === 'manuel';

  const handleApplyPromo = async () => {
    if (!promoInput.trim()) return;
    if (!isAuthenticated()) {
      setPromoMsg({ ok: false, text: 'Connectez-vous pour appliquer un code promo.' });
      return;
    }
    setApplyingPromo(true);
    setPromoMsg(null);
    const res = await validatePromoCode(promoInput.trim(), totalAmount);
    setApplyingPromo(false);

    if (res.success && res.code) {
      const discount = res.discountAmount || 0;
      setAppliedPromo({ code: res.code, discount });
      setPromoMsg({
        ok: true,
        text: `Code ${res.code} appliqué (-${discount.toLocaleString('fr-FR')} FCFA)`,
      });
    } else {
      setAppliedPromo(null);
      setPromoMsg({ ok: false, text: res.error || 'Code promo invalide.' });
    }
  };

  const handleConfirm = async () => {
    if (!isAuthenticated()) {
      onOpenChange(false);
      navigate('/login');
      return;
    }

    if (!isProfileComplete(getStoredUser())) {
      setNeedsOnboarding(true);
      setError('Veuillez compléter vos informations de profil avant de réserver.');
      return;
    }

    setLoading(true);
    setError('');

    const res = await createReservation(trajet.idtrajet, places, appliedPromo?.code);
    setLoading(false);

    if (res.success && res.reservation) {
      setConfirmedReservation(res.reservation);
      setSuccessMessage(res.message || 'Réservation enregistrée !');
      onBooked?.(res.reservation);
    } else if (res.code === 'PROFILE_INCOMPLETE') {
      setNeedsOnboarding(true);
      setError(res.error || 'Votre profil est incomplet.');
    } else {
      setError(res.error || 'Impossible de finaliser la réservation.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-6">
        {!confirmedReservation ? (
          <>
            <DialogHeader>
              <DialogTitle className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Ticket className="w-5 h-5 text-[#1D63ED]" />
                Réserver votre place
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
                Vérifiez les détails du trajet et choisissez le nombre de places souhaité.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              {/* Récapitulatif trajet */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <MapPin className="w-4 h-4 text-[#1D63ED] shrink-0" />
                  <span>{trajet.lieu_depart}</span>
                  <span className="text-slate-400">→</span>
                  <span>{trajet.lieu_arrivee}</span>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    {trajet.datedepart}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    {String(trajet.heuredepart).slice(0, 5)}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    {trajet.placesdispo} place(s) disponible(s)
                  </span>
                </div>

                <div className="pt-1">
                  <span
                    className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      isManual
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    }`}
                  >
                    {isManual
                      ? 'Validation manuelle par le conducteur'
                      : 'Confirmation instantanée'}
                  </span>
                </div>
              </div>

              {/* Sélecteur de places */}
              <div className="flex items-center justify-between p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Nombre de places
                  </p>
                  <p className="text-xs text-slate-500">
                    {unitPrice.toLocaleString('fr-FR')} FCFA / place
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setPlaces((p) => Math.max(1, p - 1));
                      setAppliedPromo(null);
                      setPromoMsg(null);
                    }}
                    disabled={places <= 1 || loading}
                    className="h-9 w-9 p-0 rounded-xl font-bold"
                  >
                    -
                  </Button>
                  <span className="w-6 text-center text-base font-black text-slate-900 dark:text-white">
                    {places}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setPlaces((p) => Math.min(maxPlaces, p + 1));
                      setAppliedPromo(null);
                      setPromoMsg(null);
                    }}
                    disabled={places >= maxPlaces || loading}
                    className="h-9 w-9 p-0 rounded-xl font-bold"
                  >
                    +
                  </Button>
                </div>
              </div>

              {/* 14.3 Code promo */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      placeholder="Code promo (optionnel)"
                      value={promoInput}
                      onChange={(e) => {
                        setPromoInput(e.target.value.toUpperCase());
                        if (appliedPromo) setAppliedPromo(null);
                      }}
                      className="h-10 pl-8 rounded-xl font-mono text-xs uppercase"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={applyingPromo || !promoInput.trim() || loading}
                    onClick={handleApplyPromo}
                    className="h-10 px-4 rounded-xl text-xs font-bold shrink-0"
                  >
                    {applyingPromo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Appliquer'}
                  </Button>
                </div>
                {promoMsg && (
                  <p className={`text-[11px] font-semibold ${promoMsg.ok ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {promoMsg.text}
                  </p>
                )}
              </div>

              {/* Total */}
              <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900">
                <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  Total à prévoir
                </span>
                <div className="text-right">
                  {appliedPromo && (
                    <span className="block text-xs line-through text-slate-400">
                      {totalAmount.toLocaleString('fr-FR')} FCFA
                    </span>
                  )}
                  <span className="text-xl font-black text-[#1D63ED]">
                    {finalTotal.toLocaleString('fr-FR')} FCFA
                  </span>
                </div>
              </div>

              {/* Politique d'annulation (Sous-module 6.7) */}
              <div className="flex items-start gap-2.5 text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Politique d&apos;annulation :</strong> Annulation gratuite jusqu&apos;à{' '}
                  <strong>2 heures</strong> avant le départ. En cas d&apos;annulation tardive (&lt; 2h),
                  une pénalité de 50 % peut s&apos;appliquer.
                </span>
              </div>

              {needsOnboarding && (
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs space-y-2.5">
                  <p className="font-semibold">
                    Profil incomplet : vous devez renseigner toutes vos informations obligatoires (identité, téléphone, adresse, pièce) avant de réserver.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      onOpenChange(false);
                      navigate('/onboarding', {
                        state: {
                          reason: 'profile_incomplete',
                          from: location,
                        },
                      });
                    }}
                    className="w-full rounded-xl text-xs font-bold bg-[#1D63ED] hover:bg-[#1552C6] text-white h-9"
                  >
                    Compléter mon profil maintenant
                  </Button>
                </div>
              )}

              {error && !needsOnboarding && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={loading}
                className="w-full sm:w-auto rounded-xl text-xs h-10"
              >
                Annuler
              </Button>
              <Button
                type="button"
                onClick={handleConfirm}
                disabled={loading}
                className="w-full sm:w-auto rounded-xl text-xs font-bold bg-[#1D63ED] hover:bg-[#1552C6] text-white h-10 px-6"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                    Confirmation...
                  </>
                ) : (
                  `Confirmer (${finalTotal.toLocaleString('fr-FR')} FCFA)`
                )}
              </Button>
            </DialogFooter>
          </>
        ) : (
          /* Vue confirmation réussie */
          <div className="py-4 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-600" />
            </div>

            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                {confirmedReservation.statut === 'confirmée'
                  ? 'Place réservée !'
                  : 'Demande envoyée !'}
              </h3>
              <p className="text-xs text-slate-500 mt-1">{successMessage}</p>
            </div>

            {confirmedReservation.code_embarquement && (
              <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800">
                <p className="text-[11px] uppercase font-bold text-slate-500 tracking-wider">
                  Votre code d&apos;embarquement
                </p>
                <p className="text-2xl font-mono font-black text-[#1D63ED] mt-1 tracking-widest">
                  {confirmedReservation.code_embarquement}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Présentez ce code au conducteur lors de la montée.
                </p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="flex-1 rounded-xl text-xs h-10"
              >
                Fermer
              </Button>
              <Button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  navigate('/reservations');
                }}
                className="flex-1 rounded-xl text-xs font-bold bg-[#1D63ED] hover:bg-[#1552C6] text-white h-10"
              >
                Voir mes réservations
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}