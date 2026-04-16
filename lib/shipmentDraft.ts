import type { BagageDraft } from '../types';

export type ShipmentDraftState = {
  depart: string;
  destination: string;
  date: string;
  trajetId?: string;
  bagages: BagageDraft[];
};

let draft: ShipmentDraftState | null = null;

export function getShipmentDraft(): ShipmentDraftState | null {
  return draft;
}

export function initShipmentDraft(partial?: Partial<ShipmentDraftState>) {
  draft = {
    depart: partial?.depart ?? 'Dakar',
    destination: partial?.destination ?? 'Paris',
    date: partial?.date ?? '2026-04-20',
    trajetId: partial?.trajetId,
    bagages: partial?.bagages ?? [],
  };
}

export function patchShipmentDraft(patch: Partial<ShipmentDraftState>) {
  if (!draft) {
    initShipmentDraft(patch);
  } else {
    draft = { ...draft, ...patch };
  }
}

export function resetShipmentDraft() {
  draft = null;
}
