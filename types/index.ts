export type UserRole = 'client' | 'transporteur' | 'admin';

export type EnvoiStatus =
  | 'en_attente'
  | 'accepte'
  | 'pris_en_charge'
  | 'en_transit'
  | 'livre'
  | 'refuse'
  | 'annule';

export type BagageType = 'valise' | 'sac' | 'carton' | 'autre';

/** Plans transporteur — aucune commission plateforme, abonnement uniquement */
export type CarrierPlan = 'basic' | 'pro';

/** État abonnement côté app (démo + sync Supabase possible) */
export interface CarrierSubscriptionState {
  plan: CarrierPlan | null;
  endsAt: string | null;
  tripsThisMonth: number;
  monthKey: string;
}

export interface UserProfile {
  id: string;
  phone: string;
  fullName: string;
  avatarUrl?: string;
  country: string;
  role: UserRole;
  suspended?: boolean;
  onboardingDone: boolean;
  verifiedTransporteur?: boolean;
}

export interface BagageDraft {
  id: string;
  type: BagageType;
  poidsEstimeKg: number;
  description: string;
  photoUri: string;
  photoContenuUri?: string;
}

export interface Trajet {
  id: string;
  transporteurId: string;
  depart: string;
  destination: string;
  dateDepart: string;
  kgDisponibles: number;
  prixParKgFcfa: number;
  carrierName?: string;
  carrierPhoto?: string;
  rating?: number;
  verified?: boolean;
  /** Abonnement Pro actif → priorité recherche + badge */
  isProCarrier?: boolean;
}

export interface Envoi {
  id: string;
  clientId: string;
  trajetId?: string;
  transporteurId?: string;
  status: EnvoiStatus;
  poidsTotalKg: number;
  prixEstimeFcfa: number;
  departSouhaite?: string;
  destinationSouhaite?: string;
  dateSouhaitee?: string;
  bagagesCount?: number;
  photoDepotUrl?: string;
  photoReceptionUrl?: string;
  photoLivraisonUrl?: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  envoiId: string;
  senderId: string;
  body: string;
  createdAt: string;
}

export interface PaiementInfo {
  id: string;
  envoiId: string;
  amountFcfa: number;
  provider: 'wave' | 'orange_money' | 'mock';
  status: 'en_attente' | 'escrow' | 'libere' | 'echoue' | 'rembourse';
}
