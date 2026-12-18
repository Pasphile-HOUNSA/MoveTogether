import { useEffect, useState, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Head } from '@inertiajs/react';
import {
  Search,
  MapPin,
  Calendar,
  Clock,
  Users,
  ArrowLeft,
  Loader2,
  Ticket,
  Car,
  Heart,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import MobileNav from '@/components/layout/MobileNav';
import BookRideModal from '@/components/reservations/BookRideModal';
import { isAuthenticated, getStoredUser, isProfileComplete } from '@/lib/auth-service';
import {
  searchAvailableRides,
  type TrajetPublic,
} from '@/lib/reservation-service';
import { getFavorites, toggleFavorite } from '@/lib/loyalty-service';

export default function RideSearchPage() {
  const [searchParams] = useSearchParams();

  const [depart, setDepart] = useState(searchParams.get('depart') || '');
  const [arrivee, setArrivee] = useState(searchParams.get('arrivee') || '');
  const [date, setDate] = useState(searchParams.get('date') || '');
  const [maxPrice, setMaxPrice] = useState('');

  const [rides, setRides] = useState<TrajetPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedTrajet, setSelectedTrajet] = useState<TrajetPublic | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<Set<number>>(new Set());

  const loadRides = useCallback(async () => {
    setLoading(true);
    setError('');
    const res = await searchAvailableRides({
      lieu_depart: depart.trim() || undefined,
      lieu_arrivee: arrivee.trim() || undefined,
      date: date || undefined,
      max_price: maxPrice ? Number(maxPrice) : undefined,
    });
    setLoading(false);
    if (res.success) {
      setRides(res.data);
    } else {
      setError(res.error || 'Erreur lors de la recherche.');
    }
  }, [depart, arrivee, date, maxPrice]);

  useEffect(() => {
    loadRides();
  }, [loadRides]);

  useEffect(() => {
    if (!isAuthenticated()) return;
    getFavorites().then((res) => {
      if (res.success) {
        setFavoriteIds(new Set(res.trajets.map((t) => t.idtrajet)));
      }
    });
  }, []);

  const handleToggleFavorite = async (idtrajet: number) => {
    const res = await toggleFavorite('trajet', idtrajet);
    if (res.success) {
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (res.favorited) next.add(idtrajet);
        else next.delete(idtrajet);
        return next;
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadRides();
  };

  const handleOpenBook = (trajet: TrajetPublic) => {
    setSelectedTrajet(trajet);
    setModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-slate-800 dark:text-slate-100 pb-24 md:pb-12">
      <Head title="Rechercher un trajet - MoveTogether" />

      {/* En-tête */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Rechercher un trajet
              </h1>
              <p className="text-[11px] text-slate-500">
                Trouvez votre covoiturage et réservez en quelques clics
              </p>
            </div>
          </div>

          {isAuthenticated() ? (
            <Link to="/reservations">
              <Button variant="outline" size="sm" className="rounded-xl text-xs font-semibold gap-1.5">
                <Ticket className="w-4 h-4 text-[#1D63ED]" />
                <span className="hidden sm:inline">Mes réservations</span>
              </Button>
            </Link>
          ) : (
            <Link to="/login">
              <Button size="sm" className="rounded-xl text-xs font-bold bg-[#1D63ED] hover:bg-[#1552C6] text-white">
                Se connecter
              </Button>
            </Link>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {isAuthenticated() && !isProfileComplete(getStoredUser()) && (
          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
            <span>
              <strong>Profil incomplet :</strong> renseignez vos informations obligatoires pour pouvoir réserver une place.
            </span>
            <Link to="/onboarding">
              <Button size="sm" className="rounded-xl bg-[#1D63ED] hover:bg-[#1552C6] text-white text-xs font-bold shrink-0">
                Compléter mon profil
              </Button>
            </Link>
          </div>
        )}

        {/* Barre de filtres */}
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
        >
          <Input
            placeholder="Départ (ex: Cotonou)"
            value={depart}
            onChange={(e) => setDepart(e.target.value)}
            className="h-11 rounded-xl"
          />
          <Input
            placeholder="Arrivée (ex: Porto-Novo)"
            value={arrivee}
            onChange={(e) => setArrivee(e.target.value)}
            className="h-11 rounded-xl"
          />
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-11 rounded-xl"
          />
          <Input
            type="number"
            placeholder="Prix max (FCFA)"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="h-11 rounded-xl"
          />
          <Button
            type="submit"
            className="h-11 rounded-xl bg-[#1D63ED] hover:bg-[#1552C6] text-white font-bold gap-2"
          >
            <Search className="w-4 h-4" />
            Rechercher
          </Button>
        </form>

        {/* Résultats */}
        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-[#1D63ED]" />
          </div>
        ) : error ? (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {error}
          </div>
        ) : rides.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-10 text-center border border-slate-200/80 dark:border-slate-800 space-y-3">
            <Car className="w-10 h-10 mx-auto text-slate-300" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Aucun trajet disponible pour ces critères
            </h2>
            <p className="text-xs text-slate-500">
              Essayez de modifier les villes, la date ou d&apos;effacer les filtres.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {rides.map((trajet) => (
              <div
                key={trajet.idtrajet}
                className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#1D63ED]/40 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
                    <MapPin className="w-4 h-4 text-[#1D63ED] shrink-0" />
                    <span>{trajet.lieu_depart}</span>
                    <span className="text-slate-400">→</span>
                    <span>{trajet.lieu_arrivee}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {trajet.datedepart}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {String(trajet.heuredepart).slice(0, 5)}
                    </span>
                    <span className="flex items-center gap-1 font-semibold text-emerald-600">
                      <Users className="w-3.5 h-3.5" />
                      {trajet.placesdispo} place(s) restante(s)
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800">
                  <div className="text-left sm:text-right">
                    <p className="text-lg font-black text-[#1D63ED]">
                      {Number(trajet.price).toLocaleString('fr-FR')} FCFA
                    </p>
                    <p className="text-[11px] text-slate-400">par place</p>
                  </div>

                  {isAuthenticated() && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleToggleFavorite(trajet.idtrajet)}
                      title={favoriteIds.has(trajet.idtrajet) ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                      className="h-10 w-10 p-0 rounded-xl shrink-0"
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          favoriteIds.has(trajet.idtrajet)
                            ? 'fill-rose-500 text-rose-500'
                            : 'text-slate-400'
                        }`}
                      />
                    </Button>
                  )}

                  <Button
                    type="button"
                    onClick={() => handleOpenBook(trajet)}
                    className="h-10 px-5 rounded-xl bg-[#1D63ED] hover:bg-[#1552C6] text-white text-xs font-bold"
                  >
                    Réserver
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <BookRideModal
        trajet={selectedTrajet}
        open={modalOpen}
        onOpenChange={setModalOpen}
        onBooked={() => loadRides()}
      />

      <MobileNav />
    </div>
  );
}