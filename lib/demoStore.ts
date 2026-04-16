import type { Envoi, Trajet, UserProfile } from '../types';

/** Données de démo quand Supabase n’est pas configuré */
export const DEMO_TRAJETS: Trajet[] = [
  {
    id: 't1',
    transporteurId: 'tr1',
    depart: 'Dakar',
    destination: 'Paris',
    dateDepart: '2026-04-20',
    kgDisponibles: 25,
    prixParKgFcfa: 3500,
    carrierName: 'Amadou D.',
    rating: 4.8,
    verified: true,
    isProCarrier: true,
  },
  {
    id: 't2',
    transporteurId: 'tr2',
    depart: 'Thiès',
    destination: 'Bruxelles',
    dateDepart: '2026-04-22',
    kgDisponibles: 15,
    prixParKgFcfa: 4200,
    carrierName: 'Fatou S.',
    rating: 4.6,
    verified: true,
    isProCarrier: false,
  },
  {
    id: 't3',
    transporteurId: 'tr3',
    depart: 'Dakar',
    destination: 'New York',
    dateDepart: '2026-05-01',
    kgDisponibles: 40,
    prixParKgFcfa: 5000,
    carrierName: 'Ibra K.',
    rating: 4.2,
    verified: false,
    isProCarrier: true,
  },
];

/** PRO en premier, puis note décroissante */
export function sortTrajetsProFirst(list: Trajet[]): Trajet[] {
  return [...list].sort((a, b) => {
    const pa = a.isProCarrier ? 1 : 0;
    const pb = b.isProCarrier ? 1 : 0;
    if (pb !== pa) return pb - pa;
    return (b.rating ?? 0) - (a.rating ?? 0);
  });
}

let demoEnvois: Envoi[] = [];

export function getDemoEnvois(): Envoi[] {
  return [...demoEnvois];
}

export function addDemoEnvoi(e: Envoi) {
  demoEnvois = [e, ...demoEnvois];
}

export function updateDemoEnvoi(id: string, patch: Partial<Envoi>) {
  demoEnvois = demoEnvois.map((x) => (x.id === id ? { ...x, ...patch } : x));
}

export function makeDemoProfile(phone: string, role: UserProfile['role']): UserProfile {
  return {
    id: 'demo-user-1',
    phone,
    fullName: 'Utilisateur Démo',
    country: 'SN',
    role,
    onboardingDone: false,
    verifiedTransporteur: role === 'transporteur',
  };
}
