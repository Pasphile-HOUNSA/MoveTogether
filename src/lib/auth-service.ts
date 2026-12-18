/**
 * Service d'authentification MoveTogether
 * Gestion passwordless par Magic Link, complétion de profil post-inscription,
 * et assignation du rôle Conducteur lors de la publication d'un trajet.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const TOKEN_KEY = 'movetogether_token';
const USER_KEY = 'movetogether_user';

export interface DriverReadiness {
    documentComplete: boolean;
    carComplete: boolean;
    missingDocFields: string[];
    missingCarFields: string[];
    documentStatus?: string;
    documentRejectionReason?: string | null;
    isExpired?: boolean;
}

export interface AuthUser {
    iduser?: number;
    email: string;
    firstname?: string;
    lastname?: string;
    name?: string;
    role?: 'passager' | 'conducteur' | 'administrateur' | string;
    phonenumber?: string;
    phone_confirmed_at?: string | null;
    phoneConfirmed?: boolean;
    address?: string;
    sex?: 'Homme' | 'Femme' | 'Autre' | string;
    birthday?: string;
    numpiece?: string;
    scanpiece?: string;
    photoIdentite?: string;
    profileComplete?: boolean;
    missingFields?: string[];
    driverReady?: DriverReadiness;
}

export interface ApiResponse<T = any> {
    success: boolean;
    message?: string;
    error?: string;
    token?: string;
    user?: T;
    data?: T;
}

export const PROFILE_FIELD_LABELS: Record<string, string> = {
    firstname: 'Prénom',
    lastname: 'Nom de famille',
    sex: 'Sexe',
    birthday: 'Date de naissance',
    phonenumber: 'Numéro de téléphone',
    address: 'Adresse de résidence',
    numpiece: "Numéro de pièce d'identité (CIP/CNI)",
};

/**
 * Retourne la liste des champs obligatoires manquants pour un utilisateur
 */
export function getMissingProfileFields(user: AuthUser | null): string[] {
    if (!user) return Object.keys(PROFILE_FIELD_LABELS);
    const missing: string[] = [];
    if (!user.firstname?.trim()) missing.push('firstname');
    if (!user.lastname?.trim()) missing.push('lastname');
    if (!user.sex?.trim()) missing.push('sex');
    if (!user.birthday || user.birthday === '2000-01-01') missing.push('birthday');
    if (!user.phonenumber?.trim()) missing.push('phonenumber');
    if (!user.address?.trim()) missing.push('address');
    if (!user.numpiece?.trim()) missing.push('numpiece');
    return missing;
}

/**
 * Vérifie si le profil utilisateur de la table 'users' est complet.
 * Vérifie prénom, nom, sexe, date de naissance, téléphone, adresse et numéro de pièce.
 */
export function isProfileComplete(user: AuthUser | null): boolean {
    if (!user) return false;
    if (typeof user.profileComplete === 'boolean') return user.profileComplete;
    return getMissingProfileFields(user).length === 0;
}

/**
 * Vérifie si l'utilisateur a le rôle conducteur
 */
export function isDriver(user: AuthUser | null): boolean {
    if (!user) return false;
    return user.role === 'conducteur';
}

/**
 * Vérifie si l'utilisateur a le rôle administrateur
 */
export function isAdmin(user: AuthUser | null): boolean {
    if (!user) return false;
    return user.role === 'admin' || user.role === 'administrateur';
}

/**
 * Récupère le profil complet de l'utilisateur connecté depuis le backend.
 * Retourne profileComplete, missingFields, driverReady.
 */
export async function fetchCurrentUser(): Promise<ApiResponse<AuthUser>> {
    const token = getStoredToken();
    if (!token) {
        return { success: false, error: 'Non authentifié' };
    }

    try {
      const response = await fetch(`${API_BASE_URL}/auth/me`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      // Si le serveur indique que le jeton/session a expiré
      if (response.status === 401 || response.status === 403) {
        clearAuth();
        if (
          typeof window !== "undefined" &&
          !window.location.pathname.startsWith("/login")
        ) {
          window.location.href = "/login?reason=session_expired";
        }
        return {
          success: false,
          error: "Votre session a expiré. Veuillez vous reconnecter.",
        };
      }

      const data = await response.json();

      if (response.ok && data.user) {
        const user: AuthUser = {
          iduser: data.user.iduser,
          email: data.user.email || "",
          firstname: data.user.firstname || "",
          lastname: data.user.lastname || "",
          name:
            [data.user.firstname, data.user.lastname]
              .filter(Boolean)
              .join(" ") || data.user.email,
          role: data.user.role || "passager",
          phonenumber: data.user.phonenumber || "",
          address: data.user.address || "",
          sex: data.user.sex || "",
          birthday: data.user.birthday || "",
          numpiece: data.user.numpiece || "",
          scanpiece: data.user.scanpiece || "",
          photoIdentite: data.user.photoIdentite || data.user.photoId || "",
          profileComplete:
            typeof data.user.profileComplete === "boolean"
              ? data.user.profileComplete
              : data.profileComplete,
          missingFields: data.user.missingFields || data.missingFields || [],
          driverReady: data.user.driverReady || data.driverReady,
        };
        // Met à jour la session locale avec les données fraîches
        saveAuth(token, user);
        return { success: true, user };
      }

      return {
        success: false,
        error: data.error || "Impossible de récupérer le profil.",
      };
    } catch {
        // Fallback : retourner les données locales
        const localUser = getStoredUser();
        if (localUser) {
            return { success: true, user: localUser };
        }
        return { success: false, error: 'Erreur réseau.' };
    }
}

/**
 * Demande au backend d'attribuer le rôle Conducteur à l'utilisateur connecté.
 * Prérequis : documents + véhicule doivent être complets (vérifiés côté serveur).
 */
export async function becomeDriver(): Promise<ApiResponse<AuthUser>> {
    const token = getStoredToken();
    if (!token) {
        return { success: false, error: 'Non authentifié' };
    }

    try {
        const response = await fetch(`${API_BASE_URL}/auth/become-driver`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
            },
        });

        const data = await response.json();

        if (response.ok) {
            // Met à jour le rôle localement après succès
            const localUser = getStoredUser();
            if (localUser) {
                const updated: AuthUser = { ...localUser, role: 'conducteur' };
                saveAuth(token, updated);
            }
            return { success: true, message: data.message, user: data.user };
        }

        return {
            success: false,
            error: data.error || data.message || 'Impossible de devenir conducteur.',
        };
    } catch {
        return { success: false, error: 'Erreur réseau. Vérifiez votre connexion.' };
    }
}

/**
 * Envoi d'un lien magique de connexion ou d'inscription par e-mail
 */
export async function sendMagicLink(
    email: string,
    profileData?: Partial<AuthUser> & { referralCode?: string }
): Promise<ApiResponse> {
    const cleanEmail = email.trim().toLowerCase();

    try {
        const response = await fetch(`${API_BASE_URL}/auth/magic-link`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                email: cleanEmail,
                ...(profileData || {}),
            }),
        });

        const data = await response.json();

        if (response.ok) {
            return {
                success: true,
                message: data.message || 'Un lien d’accès sécurisé a été envoyé à votre adresse e-mail.',
            };
        }

        // Si le serveur backend a retourné une erreur formelle
        return {
            success: false,
            error: data.error || data.message || "Impossible d'envoyer le lien de connexion.",
        };
    } catch {
        return {
            success: false,
            error: 'Impossible de joindre le serveur. Vérifiez que le backend est bien démarré.',
        };
    }
}

/**
 * Validation d'un jeton de lien magique
 */
export async function verifyMagicLink(token: string): Promise<ApiResponse<AuthUser>> {
    try {
        const response = await fetch(`${API_BASE_URL}/auth/verify-magic-link?token=${encodeURIComponent(token)}`, {
            method: 'GET',
            headers: {
                'Accept': 'application/json',
            },
        });

        const data = await response.json();

        if (response.ok && data.token) {
            const user: AuthUser = {
                iduser: data.user?.iduser,
                email: data.user?.email || '',
                firstname: data.user?.firstname || '',
                lastname: data.user?.lastname || '',
                name: [data.user?.firstname, data.user?.lastname].filter(Boolean).join(' ') || data.user?.email,
                role: data.user?.role || 'passager',
                phonenumber: data.user?.phonenumber || '',
                address: data.user?.address || '',
                sex: data.user?.sex || '',
                birthday: data.user?.birthday || '',
                numpiece: data.user?.numpiece || '',
                scanpiece: data.user?.scanpiece || '',
                photoIdentite: data.user?.photoIdentite || data.user?.photoId || '',
                profileComplete: data.user?.profileComplete,
                missingFields: data.user?.missingFields || [],
                driverReady: data.user?.driverReady,
            };

            saveAuth(data.token, user);

            return {
                success: true,
                token: data.token,
                user,
                message: data.message || 'Authentification confirmée.',
            };
        }

        return {
            success: false,
            error: data?.error || 'Ce lien de connexion est invalide ou a expiré.',
        };
    } catch {
        return {
            success: false,
            error: 'Impossible de joindre le serveur pour valider votre lien de connexion.',
        };
    }
}

/**
 * Mise à jour du profil utilisateur (post-inscription / onboarding)
 */
export async function updateUserProfile(profileData: Partial<AuthUser>): Promise<ApiResponse<AuthUser>> {
    const currentUser = getStoredUser();
    const token = getStoredToken();

    const updatedUser: AuthUser = {
        ...(currentUser || { email: '' }),
        ...profileData,
        name: [profileData.firstname || currentUser?.firstname, profileData.lastname || currentUser?.lastname]
            .filter(Boolean)
            .join(' ') || currentUser?.email || '',
    };

    try {
        const response = await fetch(`${API_BASE_URL}/auth/profile`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({
                ...profileData,
                iduser: currentUser?.iduser,
                email: currentUser?.email,
            }),
        });

        if (response.status === 401) {
            clearAuth();
            if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
                window.location.href = '/login?reason=session_expired';
            }
            return {
                success: false,
                error: 'Votre session a expiré. Veuillez vous reconnecter.',
            };
        }

        const data = await response.json().catch(() => ({}));

        if (response.ok) {
            const serverUser: AuthUser = {
                ...updatedUser,
                ...data.user,
                missingFields: data.user?.missingFields || data.missingFields || [],
            };
            if (token) {
                saveAuth(token, serverUser);
            }
            return {
                success: true,
                user: serverUser,
                message: data.message || 'Profil enregistré avec succès.',
            };
        }

        return {
            success: false,
            error: data.error || data.message || 'Erreur lors de la mise à jour du profil.',
        };
    } catch {
        return {
            success: false,
            error: 'Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.',
        };
    }
}

export const saveUserProfile = updateUserProfile;

/**
 * Sauvegarde de la session locale
 */
export function saveAuth(token: string, user: AuthUser): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
}

/**
 * Récupération du jeton JWT courant
 */
export function getStoredToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(TOKEN_KEY);
}

/**
 * Récupération des informations de l'utilisateur connecté
 */
export function getStoredUser(): AuthUser | null {
    if (typeof window === 'undefined') return null;
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

/**
 * Vérifie si un jeton JWT est expiré en décodant son payload (champ exp)
 */
export function isTokenExpired(token: string | null): boolean {
    if (!token) return true;
    try {
        const parts = token.split('.');
        if (parts.length !== 3) return true; // Rejeter tout jeton qui n'est pas un vrai JWT (ex: ancien jeton local)
        const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
        if (!payload.exp) return false;
        // exp est en secondes, Date.now() en millisecondes
        return payload.exp * 1000 < Date.now();
    } catch {
        return true;
    }
}

/**
 * Déconnexion locale
 */
export function clearAuth(): void {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
}

/**
 * Déconnexion avec révocation de session côté backend
 */
export async function logoutUser(): Promise<void> {
    const token = getStoredToken();
    if (token) {
        try {
            await fetch(`${API_BASE_URL}/auth/logout`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
            });
        } catch {}
    }
    clearAuth();
}

/**
 * Vérification de l'état de connexion.
 * Si le token est expiré, vide automatiquement le stockage local.
 */
export function isAuthenticated(): boolean {
    const token = getStoredToken();
    if (!token) return false;

    if (isTokenExpired(token)) {
        clearAuth();
        return false;
    }
    return true;
}

/**
 * Envoie un code OTP par SMS pour vérifier le numéro de téléphone
 */
export async function sendPhoneOtp(phonenumber: string): Promise<ApiResponse<{ otpCode?: string; phonenumber?: string }>> {
    try {
        const token = getStoredToken();
        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
        };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${API_BASE_URL}/auth/send-phone-otp`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ phonenumber }),
        });

        const data = await res.json();
        if (!res.ok) {
            return { success: false, error: data.error || "Erreur lors de l'envoi du code SMS" };
        }
        return {
            success: true,
            message: data.message,
            data: { otpCode: data.otpCode, phonenumber: data.phonenumber },
        };
    } catch {
        return { success: false, error: 'Impossible de contacter le serveur SMS.' };
    }
}

/**
 * Valide le code OTP saisi par l'utilisateur
 */
export async function verifyPhoneOtp(
    phonenumber: string,
    code: string
): Promise<ApiResponse<{ verifiedAt?: string }>> {
    try {
        const token = getStoredToken();
        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
        };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${API_BASE_URL}/auth/verify-phone-otp`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ phonenumber, code }),
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
            return {
                success: false,
                error: data.error || 'Code de vérification incorrect ou expiré.',
            };
        }

        // Mettre à jour localement les infos utilisateur
        const stored = getStoredUser();
        if (stored && token) {
            saveAuth(token, {
                ...stored,
                phonenumber: data.phonenumber || phonenumber,
                phoneConfirmed: true,
                phone_confirmed_at: data.verifiedAt || new Date().toISOString(),
            });
        }

        return {
            success: true,
            message: data.message || 'Numéro de téléphone vérifié avec succès.',
            data: { verifiedAt: data.verifiedAt },
        };
    } catch {
        return { success: false, error: 'Erreur lors de la validation du code OTP.' };
    }
}

/**
 * Désactivation temporaire du compte utilisateur
 */
export async function deactivateAccount(): Promise<ApiResponse> {
    const token = getStoredToken();
    if (!token) return { success: false, error: 'Non authentifié.' };

    try {
        const res = await fetch(`${API_BASE_URL}/auth/deactivate-account`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
            },
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
            return { success: false, error: data.error || 'Erreur lors de la désactivation du compte.' };
        }
        clearAuth();
        return { success: true, message: data.message };
    } catch {
        return { success: false, error: 'Erreur réseau lors de la désactivation.' };
    }
}

/**
 * Suppression définitive du compte conforme APDP / RGPD
 */
export async function deleteAccount(confirmation: string): Promise<ApiResponse> {
    const token = getStoredToken();
    if (!token) return { success: false, error: 'Non authentifié.' };

    try {
        const res = await fetch(`${API_BASE_URL}/auth/delete-account`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ confirmation }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
            return { success: false, error: data.error || 'Erreur lors de la suppression du compte.' };
        }
        clearAuth();
        return { success: true, message: data.message };
    } catch {
        return { success: false, error: 'Erreur réseau lors de la suppression.' };
    }
}

