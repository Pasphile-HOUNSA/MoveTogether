import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Search, Plus, LayoutDashboard, User, Ticket } from 'lucide-react';
import {
  isAuthenticated,
  getStoredUser,
  fetchCurrentUser,
  isDriver,
  isAdmin,
  type AuthUser,
} from '@/lib/auth-service';
import { resolveAuthenticatedFileUrl } from '@/lib/secure-file';
import { getUnreadCounts, subscribeToCommunicationStream } from '@/lib/communication-service';

export default function MobileNav() {
  const location = useLocation();
  const currentPath = location.pathname;

  const [isAuth, setIsAuth] = useState<boolean>(() => isAuthenticated());
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser());
  const [unreadTotal, setUnreadTotal] = useState(0);

  useEffect(() => {
    // Vérification de l'état d'authentification
    const authStatus = isAuthenticated();
    setIsAuth(authStatus);

    if (authStatus) {
      const stored = getStoredUser();
      if (stored) setUser(stored);

      fetchCurrentUser().then((res) => {
        if (res.success && res.user) {
          setUser(res.user);
        }
      });

      getUnreadCounts().then((res) => {
        if (res.success) setUnreadTotal(res.counts.totalUnread);
      });

      return subscribeToCommunicationStream({
        onNotification: () => setUnreadTotal((c) => c + 1),
        onNewMessage: () => setUnreadTotal((c) => c + 1),
      });
    }
  }, [currentPath]);

  // Si l'utilisateur n'est pas connecté, la barre du bas ne s'affiche pas
  if (!isAuth) {
    return null;
  }

  const avatarUrl = resolveAuthenticatedFileUrl(
    user?.photoIdentite || (user as any)?.avatar_url || null
  );

  const getInitials = (name?: string) => {
    if (!name) return 'U';
    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('');
  };

  const displayName =
    [user?.firstname, user?.lastname].filter(Boolean).join(' ') ||
    user?.name ||
    user?.email ||
    '';

  const canPublish = isDriver(user) || isAdmin(user);

  const isHome = currentPath === '/' || currentPath === '/home';
  const isSearch = currentPath.startsWith('/rides/search');
  const isPublish =
    currentPath.startsWith('/rides/verify-before-publish') ||
    currentPath.startsWith('/rides/create');
  const isReservations = currentPath.startsWith('/reservations');
  const isDashboard = currentPath === '/dashboard';
  const isProfile =
    currentPath.startsWith('/settings') ||
    currentPath.startsWith('/uploadProfile') ||
    currentPath.startsWith('/documents');

  return (
    <nav
      aria-label="Navigation principale mobile"
      className="fixed inset-x-0 bottom-0 z-50 md:hidden bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-slate-800 shadow-[0_-8px_30px_rgba(0,0,0,0.08)] px-2 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="flex items-center justify-around max-w-md mx-auto relative">
        {/* 1. Accueil */}
        <Link
          to="/"
          className={`flex flex-col items-center justify-center min-w-[56px] py-1 transition-all duration-200 ${
            isHome
              ? 'text-[#1D63ED] scale-105'
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <div className="relative">
            <Home
              className={`w-5 h-5 transition-transform ${
                isHome ? 'stroke-[2.5px]' : 'stroke-[1.8px]'
              }`}
            />
           
          </div>
          <span
            className={`text-[10px] mt-1 tracking-tight ${
              isHome ? 'font-extrabold text-[#1D63ED]' : 'font-semibold'
            }`}
          >
            Accueil
          </span>
        </Link>

        {/* 2. Recherche */}
        <Link
          to="/rides/search"
          className={`flex flex-col items-center justify-center min-w-[56px] py-1 transition-all duration-200 ${
            isSearch
              ? 'text-[#1D63ED] scale-105'
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <div className="relative">
            <Search
              className={`w-5 h-5 transition-transform ${
                isSearch ? 'stroke-[2.5px]' : 'stroke-[1.8px]'
              }`}
            />
            
          </div>
          <span
            className={`text-[10px] mt-1 tracking-tight ${
              isSearch ? 'font-extrabold text-[#1D63ED]' : 'font-semibold'
            }`}
          >
            Recherche
          </span>
        </Link>

        {/* 3. Bouton central adapté au rôle (Conducteur: Publier / Passager: Mes Réservations) */}
        <div className="relative -mt-7 flex flex-col items-center">
          <Link
            to={canPublish ? '/rides/verify-before-publish' : '/reservations'}
            className="group relative flex h-13 w-13 items-center justify-center rounded-full bg-gradient-to-tr from-[#1D63ED] to-[#3B82F6] text-white shadow-lg shadow-blue-500/35 ring-4 ring-white dark:ring-slate-900 active:scale-95 transition-all duration-200"
            title={canPublish ? 'Publier un trajet' : 'Mes réservations'}
          >
            {canPublish ? (
              <Plus className="h-5 w-5 stroke-[2.5px] transition-transform group-hover:rotate-90 group-hover:scale-110 duration-200" />
            ) : (
              <Ticket className="h-5 w-5 stroke-[2.2px] transition-transform group-hover:scale-110 duration-200" />
            )}
            <span className="sr-only">
              {canPublish ? 'Publier un trajet' : 'Mes réservations'}
            </span>
          </Link>
          <span
            className={`text-[10px] mt-1 tracking-tight ${
              (canPublish ? isPublish : isReservations)
                ? 'font-extrabold text-[#1D63ED]'
                : 'font-semibold text-slate-600 dark:text-slate-400'
            }`}
          >
            {canPublish ? 'Publier' : 'Réservations'}
          </span>
        </div>

        {/* 4. Tableau de bord */}
        <Link
          to="/dashboard"
          className={`flex flex-col items-center justify-center min-w-[56px] py-1 transition-all duration-200 ${
            isDashboard
              ? 'text-[#1D63ED] scale-105'
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <div className="relative">
            <LayoutDashboard
              className={`w-5 h-5 transition-transform ${
                isDashboard ? 'stroke-[2.5px]' : 'stroke-[1.8px]'
              }`}
            />
            {unreadTotal > 0 && (
              <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-black flex items-center justify-center">
                {unreadTotal > 9 ? '9+' : unreadTotal}
              </span>
            )}
          </div>
          <span
            className={`text-[10px] mt-1 tracking-tight ${
              isDashboard ? 'font-extrabold text-[#1D63ED]' : 'font-semibold'
            }`}
          >
            Dashboard
          </span>
        </Link>

        {/* 5. Profil (avec photo utilisateur déchiffrée ou icône) */}
        <Link
          to="/settings/profile"
          className={`flex flex-col items-center justify-center min-w-[56px] py-1 transition-all duration-200 ${
            isProfile
              ? 'text-[#1D63ED] scale-105'
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <div className="relative">
            <div
              className={`w-6 h-6 rounded-full overflow-hidden flex items-center justify-center text-[10px] font-bold transition-all ${
                isProfile
                  ? 'ring-2 ring-[#1D63ED] ring-offset-1 ring-offset-white dark:ring-offset-slate-900 bg-[#1D63ED] text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
              }`}
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="w-full h-full object-cover"
                />
              ) : user ? (
                <span>{getInitials(displayName)}</span>
              ) : (
                <User className="w-3.5 h-3.5" />
              )}
            </div>

          </div>
          <span
            className={`text-[10px] mt-1 tracking-tight ${
              isProfile ? 'font-extrabold text-[#1D63ED]' : 'font-semibold'
            }`}
          >
            Profil
          </span>
        </Link>
      </div>
    </nav>
  );
}
