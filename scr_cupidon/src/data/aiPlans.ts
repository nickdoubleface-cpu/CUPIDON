import type { SubscriptionPlanId } from '../types';

export interface AiPlanTier {
  label: string;
  contextMessages: number;
  responseGuidance: string;
}

export const AI_PLAN_TIERS: Record<SubscriptionPlanId, AiPlanTier> = {
  free: {
    label: 'Debaz',
    contextMessages: 4,
    responseGuidance: 'Bay yon repons kout, dirèk, 1 a 2 fraz; sèvi ak kontèks ki pi enpòtan an.',
  },
  pro: {
    label: 'Estanda',
    contextMessages: 6,
    responseGuidance: 'Bay yon repons natirèl 2 a 3 fraz, sonje preferans ki parèt nan kontèks la.',
  },
  premium: {
    label: 'Avanse',
    contextMessages: 8,
    responseGuidance: 'Bay yon repons pèsonalize 2 a 4 fraz, konekte emosyon ak detay enpòtan yo.',
  },
  vip: {
    label: 'Konplè',
    contextMessages: 10,
    responseGuidance: 'Bay yon repons nuanse 3 a 5 fraz, rete konsistan ak pèsonalite ak istwa avatar la.',
  },
};
