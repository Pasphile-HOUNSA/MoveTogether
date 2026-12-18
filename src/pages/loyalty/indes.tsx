import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Head } from '@inertiajs/react';
import {
  Menu,
  ChevronRight,
  Heart,
  Gift,
  Award,
  Tag,
  Copy,
  Check,
  Trash2,
  MapPin,
  Calendar,
  Clock,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Plus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import Sidebar from '@/components/layout/Sidebar';
import MobileNav from '@/components/layout/MobileNav';
import BookRideModal from '@/components/reservations/BookRideModal';
import { getStoredUser, isAdmin, type AuthUser } from '@/lib/auth-service';
import type { TrajetPublic } from '@/lib/reservation-service';
import {
  getFavorites,
  toggleFavorite,
  getReferralSummary,
  applyReferralCode,
  getLoyaltySummary,
  listPromoCodes,
  createPromoCode,
  togglePromoStatus,
  type FavoriteTrajet,
  type FavoriteDriver,
  type ReferralItem,
  type LoyaltySummary,
  type PromoCodeItem,
} from '@/lib/loyalty-service';

type LoyaltyTab = 'favorites' | 'referral' | 'loyalty' | 'promo';

export default function LoyaltyPage() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [user] = useState<AuthUser | null>(() => getStoredUser());
  const admin = isAdmin(user);

  const [tab, setTab] = useState<LoyaltyTab>('favorites');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // 14.1 Favoris
  const [favTrajets, setFavTrajets] = useState<FavoriteTrajet[]>([]);
  const [favDrivers, setFavDrivers] = useState<FavoriteDriver[]>([]);
  const [bookTrajet, setBookTrajet] = useState<TrajetPublic | null>(null);
  const [bookOpen, setBookOpen] = useState(false);

  // 14.2 Parrainage
  const [myReferralCode, setMyReferralCode] = useState('');
  const [alreadyReferred, setAlreadyReferred] = useState(false);
  const [referrals, setReferrals] = useState<ReferralItem[]>([]);
  const [friendCode, setFriendCode] = useState('');
  const [copied, setCopied] = useState(false);

  // 14.4 Fidélité
  const [loyalty, setLoyalty] = useState<LoyaltySummary | null>(null);

  // 14.3 Codes promo (admin)
  const [promoCodes, setPromoCodes] = useState<PromoCodeItem[]>([]);
  const [newPromo, setNewPromo] = useState({
    code: '',
    description: '',
    discount_type: 'fixed' as 'fixed' | 'percent',
    discount_value: '500',
    min_amount: '0',
    max_uses: '',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [favRes, refRes, loyRes] = await Promise.all([
      getFavorites(),
      getReferralSummary(),
      getLoyaltySummary(),
    ]);
    if (favRes.success) {
      setFavTrajets(favRes.trajets);
      setFavDrivers(favRes.drivers);
    }
    if (refRes.success) {
      setMyReferralCode(refRes.referralCode || '');
      setAlreadyReferred(Boolean(refRes.alreadyReferred));
      setReferrals(refRes.referrals);
    }
    if (loyRes.success && loyRes.data) {
      setLoyalty(loyRes.data);
    }
    if (admin) {
      setPromoCodes(await listPromoCodes());
    }
    setLoading(false);
  }, [admin]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCopyCode = () => {
    if (!myReferralCode) return;
    navigator.clipboard?.writeText(myReferralCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleApplyReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await applyReferralCode(friendCode);
    if (res.success) {
      setFeedback({ type: 'success', text: res.message || 'Code appliqué !' });
      setFriendCode('');
      loadAll();
    } else {
      setFeedback({ type: 'error', text: res.error || 'Code invalide.' });
    }
  };

  const handleRemoveFavorite = async (type: 'trajet' | 'driver', id: number) => {
    await toggleFavorite(type, id);
    loadAll();
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createPromoCode({
      code: newPromo.code,
      description: newPromo.description || undefined,
      discount_type: newPromo.discount_type,
      discount_value: Number(newPromo.discount_value),
      min_amount: Number(newPromo.min_amount) || 0,
      max_uses: newPromo.max_uses ? Number(newPromo.max_uses) : null,
    });
    if (res.success) {
      setFeedback({ type: 'success', text: 'Code promo créé !' });
      setNewPromo({
        code: '',
        description: '',
        discount_type: 'fixed',
        discount_value: '500',
        min_amount: '0',
        max_uses: '',
      });
      setPromoCodes(await listPromoCodes());
    } else {
      setFeedback({ type: 'error', text: res.error || 'Erreur création.' });
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex font-sans pb-20 md:pb-0 overflow-x-hidden">
      <Head title="Fidélité, Favoris & Parrainage - MoveTogether" />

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
                Fidélité & Avantages
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-5xl w-full mx-auto space-y-6">
          {/* Onglets */}
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'favorites' as const, label: 'Favoris', icon: Heart },
              { id: 'referral' as const, label: 'Parrainage', icon: Gift },
              { id: 'loyalty' as const, label: 'Fidélité & Badges', icon: Award },
              ...(admin ? [{ id: 'promo' as const, label: 'Codes Promo (Admin)', icon: Tag }] : []),
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border transition-colors cursor-pointer ${
                    tab === item.id
                      ? 'bg-[#1D63ED] border-[#1D63ED] text-white'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-2xl flex items-center gap-2.5 text-xs font-semibold ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border border-rose-200 text-rose-800'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {loading ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="w-8 h-8 animate-spin text-[#1D63ED]" />
            </div>
          ) : tab === 'favorites' ? (
            /* 14.1 FAVORIS */
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200/80 dark:border-slate-800 space-y-4">
                <h2 className="text-base font-bold">Trajets favoris ({favTrajets.length})</h2>
                {favTrajets.length === 0 ? (
                  <p className="text-xs text-slate-500">Aucun trajet favori pour le moment.</p>
                ) : (
                  <div className="space-y-3">
                    {favTrajets.map((t) => (
                      <div
                        key={t.idfavorite}
                        className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <p className="text-sm font-extrabold flex items-center gap-1.5">
                            <MapPin className="w-4 h-4 text-[#1D63ED]" />
                            {t.lieu_depart} → {t.lieu_arrivee}
                          </p>
                          <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5" /> {t.datedepart}
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" /> {String(t.heuredepart).slice(0, 5)}
                            </span>
                            <span className="font-bold text-[#1D63ED]">
                              {Number(t.price).toLocaleString('fr-FR')} FCFA
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              setBookTrajet(t);
                              setBookOpen(true);
                            }}
                            className="h-9 px-4 rounded-xl bg-[#1D63ED] text-white text-xs font-bold"
                          >
                            Réserver vite
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleRemoveFavorite('trajet', t.idtrajet)}
                            className="h-9 w-9 p-0 rounded-xl text-rose-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200/80 dark:border-slate-800 space-y-4">
                <h2 className="text-base font-bold">Conducteurs favoris ({favDrivers.length})</h2>
                {favDrivers.length === 0 ? (
                  <p className="text-xs text-slate-500">Aucun conducteur favori enregistré.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {favDrivers.map((d) => (
                      <div
                        key={d.idfavorite}
                        className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                      >
                        <span className="text-sm font-bold">
                          {d.firstname} {d.lastname}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleRemoveFavorite('driver', d.driver_id)}
                          className="h-8 w-8 p-0 rounded-xl text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : tab === 'referral' ? (
            /* 14.2 PARRAINAGE */
            <div className="space-y-6">
              <div className="bg-gradient-to-br from-[#1D63ED] to-[#0D3B99] rounded-3xl p-6 text-white space-y-4">
                <h2 className="text-lg font-extrabold">Invitez vos amis et gagnez 100 points</h2>
                <p className="text-xs text-blue-100">
                  Partagez votre code personnel : votre filleul reçoit +50 points dès son 1er trajet et vous recevez +100 points.
                </p>
                <div className="flex items-center gap-3 bg-white/15 p-3 rounded-2xl max-w-sm">
                  <span className="font-mono font-black text-lg tracking-widest flex-1">
                    {myReferralCode || '...'}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleCopyCode}
                    className="bg-white text-[#1D63ED] hover:bg-blue-50 rounded-xl text-xs font-bold gap-1"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copié' : 'Copier'}
                  </Button>
                </div>
              </div>

              {!alreadyReferred && (
                <form
                  onSubmit={handleApplyReferral}
                  className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row items-end gap-3"
                >
                  <div className="flex-1 w-full space-y-1.5">
                    <Label className="text-xs font-bold">Vous avez été parrainé ? Entrez le code</Label>
                    <Input
                      placeholder="Ex: MT-8F3K2A"
                      value={friendCode}
                      onChange={(e) => setFriendCode(e.target.value.toUpperCase())}
                      className="h-11 rounded-xl font-mono uppercase"
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={!friendCode.trim()}
                    className="h-11 px-5 rounded-xl bg-[#1D63ED] text-white text-xs font-bold"
                  >
                    Appliquer
                  </Button>
                </form>
              )}

              <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200/80 dark:border-slate-800 space-y-3">
                <h3 className="text-sm font-bold">Mes filleuls ({referrals.length})</h3>
                {referrals.length === 0 ? (
                  <p className="text-xs text-slate-500">Aucune invitation enregistrée.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {referrals.map((r) => (
                      <div key={r.idreferral} className="py-3 flex items-center justify-between text-xs">
                        <span className="font-semibold">
                          {[r.firstname, r.lastname].filter(Boolean).join(' ') || r.email}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-bold ${
                            r.statut === 'valide'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {r.statut === 'valide' ? `+${r.reward_points} pts validés` : 'En attente du 1er trajet'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : tab === 'loyalty' && loyalty ? (
            /* 14.4 FIDÉLITÉ */
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200/80 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-400">Niveau actuel</p>
                    <h2 className="text-2xl font-black text-[#1D63ED]">{loyalty.level}</h2>
                    <p className="text-xs text-slate-500">{loyalty.perk}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-3xl font-black">{loyalty.totalPoints}</p>
                    <p className="text-xs text-slate-400">points</p>
                  </div>
                </div>

                <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                  <div
                    className="bg-[#1D63ED] h-full rounded-full transition-all"
                    style={{ width: `${loyalty.progressPercent}%` }}
                  />
                </div>
                {loyalty.nextLevel && (
                  <p className="text-[11px] text-slate-500">
                    Encore <strong>{loyalty.pointsToNext} points</strong> pour atteindre le niveau {loyalty.nextLevel}.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {loyalty.badges.map((b) => (
                  <div
                    key={b.id}
                    className={`p-4 rounded-2xl border ${
                      b.unlocked
                        ? 'bg-emerald-50/60 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-900'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 opacity-60'
                    }`}
                  >
                    <p className="text-sm font-bold">{b.label}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{b.description}</p>
                  </div>
                ))}
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200/80 dark:border-slate-800 space-y-3">
                <h3 className="text-sm font-bold">Historique des points</h3>
                {loyalty.history.length === 0 ? (
                  <p className="text-xs text-slate-500">Aucun mouvement de points encore.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {loyalty.history.map((h) => (
                      <div key={h.idloyalty} className="py-3 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-semibold">{h.description}</p>
                          <p className="text-[11px] text-slate-400">
                            {new Date(h.created_at).toLocaleDateString('fr-FR')}
                          </p>
                        </div>
                        <span className="font-black text-emerald-600">+{h.points} pts</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* 14.3 ADMIN CODES PROMO */
            <div className="space-y-6">
              <form
                onSubmit={handleCreatePromo}
                className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200/80 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3"
              >
                <Input
                  required
                  placeholder="Code (ex: BENIN10)"
                  value={newPromo.code}
                  onChange={(e) => setNewPromo({ ...newPromo, code: e.target.value.toUpperCase() })}
                  className="h-10 rounded-xl font-mono uppercase"
                />
                <select
                  value={newPromo.discount_type}
                  onChange={(e) =>
                    setNewPromo({ ...newPromo, discount_type: e.target.value as 'fixed' | 'percent' })
                  }
                  className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs bg-transparent"
                >
                  <option value="fixed">Réduction fixe (FCFA)</option>
                  <option value="percent">Pourcentage (%)</option>
                </select>
                <Input
                  type="number"
                  required
                  placeholder="Valeur (ex: 500)"
                  value={newPromo.discount_value}
                  onChange={(e) => setNewPromo({ ...newPromo, discount_value: e.target.value })}
                  className="h-10 rounded-xl"
                />
                <Input
                  type="number"
                  placeholder="Montant min (FCFA)"
                  value={newPromo.min_amount}
                  onChange={(e) => setNewPromo({ ...newPromo, min_amount: e.target.value })}
                  className="h-10 rounded-xl"
                />
                <Input
                  type="number"
                  placeholder="Max utilisations"
                  value={newPromo.max_uses}
                  onChange={(e) => setNewPromo({ ...newPromo, max_uses: e.target.value })}
                  className="h-10 rounded-xl"
                />
                <Button type="submit" className="h-10 rounded-xl bg-[#1D63ED] text-white text-xs font-bold gap-1">
                  <Plus className="w-4 h-4" /> Créer le code
                </Button>
              </form>

              <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {promoCodes.map((p) => (
                  <div key={p.idpromo} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-mono font-black text-sm">{p.code}</p>
                      <p className="text-slate-500">
                        -{p.discount_value} {p.discount_type === 'percent' ? '%' : 'FCFA'} •{' '}
                        {p.uses_count}/{p.max_uses ?? '∞'} utilisations
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        await togglePromoStatus(p.idpromo);
                        setPromoCodes(await listPromoCodes());
                      }}
                      className="rounded-xl text-xs"
                    >
                      {p.is_active ? 'Désactiver' : 'Activer'}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>

      <BookRideModal
        trajet={bookTrajet}
        open={bookOpen}
        onOpenChange={setBookOpen}
      />

      <MobileNav />
    </div>
  );
}