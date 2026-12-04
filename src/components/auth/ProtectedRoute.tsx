import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import {
    isAuthenticated,
    getStoredUser,
    fetchCurrentUser,
    isProfileComplete,
    getMissingProfileFields,
    type AuthUser,
} from '@/lib/auth-service';

interface ProtectedRouteProps {
    children: React.ReactNode;
    allowedRoles?: string[];
    roleRedirectTo?: string;
}

/**
 * Composant de protection des routes MoveTogether.
 * Vérifie d'abord :
 * 1. Que l'utilisateur est bien connecté.
 * 2. Que toutes les informations de la table 'users' sont complètes.
 * 3. Optionnellement, que le rôle de l'utilisateur est autorisé pour cette route.
 */
export default function ProtectedRoute({
    children,
    allowedRoles,
    roleRedirectTo = '/dashboard',
}: ProtectedRouteProps) {
    const location = useLocation();
    const [loading, setLoading] = useState(true);
    const [user, setUser] = useState<AuthUser | null>(() => getStoredUser());
    const [hasToken, setHasToken] = useState(() => isAuthenticated());

    useEffect(() => {
        if (!isAuthenticated()) {
            setHasToken(false);
            setLoading(false);
            return;
        }

        setHasToken(true);

        // Synchroniser avec l'API backend pour vérifier l'exhaustivité réelle en base de données
        fetchCurrentUser()
            .then((res) => {
                if (res.success && res.user) {
                    setUser(res.user);
                } else if (!isAuthenticated()) {
                    setHasToken(false);
                    setUser(null);
                }
            })
            .catch(() => {
                // En cas d'erreur réseau, s'appuyer sur le cache local
                if (!isAuthenticated()) {
                    setHasToken(false);
                    setUser(null);
                }
            })
            .finally(() => {
                setLoading(false);
            });
    }, [location.pathname]);

    // 1. Utilisateur non connecté
    if (!hasToken) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    // 2. Vérification en cours
    if (loading && !user) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 gap-3">
                <Loader2 className="w-8 h-8 animate-spin text-[#1D63ED]" />
                <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                    Vérification de votre compte...
                </p>
            </div>
        );
    }

    // 3. Contrôle strict de complétion de la table users
    const complete = isProfileComplete(user);

    if (!complete) {
        const missingFields =
            user?.missingFields && user.missingFields.length > 0
                ? user.missingFields
                : getMissingProfileFields(user);

        // Redirection forcée vers l'onboarding avec le chemin d'origine et les champs manquants
        return (
            <Navigate
                to="/onboarding"
                state={{
                    from: location,
                    reason: 'profile_incomplete',
                    missingFields,
                }}
                replace
            />
        );
    }

    // 4. Contrôle optionnel du rôle utilisateur
    if (allowedRoles && allowedRoles.length > 0) {
        const userRole = (user?.role || 'passager').toLowerCase();
        const isAllowed = allowedRoles.some((r) => r.toLowerCase() === userRole);

        if (!isAllowed) {
            if (loading) {
                return (
                    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 gap-3">
                        <Loader2 className="w-8 h-8 animate-spin text-[#1D63ED]" />
                        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                            Vérification de vos autorisations...
                        </p>
                    </div>
                );
            }
            return <Navigate to={roleRedirectTo} replace />;
        }
    }

    // 5. Profil complet et rôle autorisé : autoriser l'accès à la page demandée
    return <>{children}</>;
}
