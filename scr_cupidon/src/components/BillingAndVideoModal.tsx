import { useState } from 'react';
import {
  Check,
  CreditCard,
  Crown,
  PlayCircle,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import { checkoutPlanApi } from '../services/api';
import {
  HTG_PER_USD,
  SUBSCRIPTION_PLANS,
  type CreditTransactionDoc,
  type PaymentMethodId,
  type SubscriptionPlanId,
  type UserProfileDoc,
} from '../types';

interface BillingViewProps {
  userProfile: UserProfileDoc;
  transactions: CreditTransactionDoc[];
  onOpenVideoReward: () => void;
}

const PAYMENT_METHODS: {
  id: PaymentMethodId;
  label: string;
  region: string;
  placeholder: string;
}[] = [
  { id: 'moncash', label: 'MonCash', region: 'Ayiti · HTG', placeholder: '+509 3XXX-XXXX' },
  { id: 'natcash', label: 'NatCash', region: 'Ayiti · HTG', placeholder: '+509 4XXX-XXXX' },
  { id: 'card', label: 'Kat Bankè', region: 'Visa / Mastercard', placeholder: '4242 •••• •••• 4242' },
  { id: 'crypto', label: 'Kripto', region: 'USDT / BTC', placeholder: '0x71C... oswa TRC20' },
];

export function BillingPlansView({
  userProfile,
  transactions,
  onOpenVideoReward,
}: BillingViewProps) {
  const [selectedPlanId, setSelectedPlanId] = useState<SubscriptionPlanId>(
    userProfile.plan === 'free' ? 'pro' : userProfile.plan,
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>('moncash');
  const [accountInput, setAccountInput] = useState('');
  const [receipt, setReceipt] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const selectedPlan =
    SUBSCRIPTION_PLANS.find((p) => p.id === selectedPlanId) || SUBSCRIPTION_PLANS[1];
  const selectedMethod =
    PAYMENT_METHODS.find((m) => m.id === paymentMethod) || PAYMENT_METHODS[0];
  const htgEquiv = Math.round(selectedPlan.priceUsd * HTG_PER_USD);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setReceipt(null);
    try {
      const res = await checkoutPlanApi({
        planId: selectedPlan.id,
        paymentMethod,
        phoneOrWallet: accountInput.trim() || selectedMethod.label,
      });
      if (!res.verified) throw new Error('Peman an poko verifye; plan an pa aktive.');
      setReceipt(
        `Plan ${res.planName} aktive (${res.reference}) · +${res.creditsGranted.toLocaleString('en-US')} kr ajoute nan balans ou.`,
      );
      setAccountInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erè pandan peman an.');
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      {/* Header & Merchant Video Action Strip */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-white/10">
        <div className="space-y-1.5">
          <p className="text-xs text-[#F5C451]">
            1.55 kr / mesaj konplè · Tèks 0.05 + Vwa TTS 0.50 + 3D 1.00
          </p>
          <h1 className="font-display text-3xl sm:text-4xl text-white">
            Kredi, Plan Abònman & Peman Lokal
          </h1>
          <p className="text-sm text-[#A197B0]">
            Balans aktyèl ou:{' '}
            <strong className="font-mono-num text-white">
              {userProfile.credits.toFixed(2)} kr
            </strong>{' '}
            (~{Math.floor(userProfile.credits / 1.55)} mesaj 3-kouch) · Plan aktif:{' '}
            <strong className="text-[#F5C451] uppercase">{userProfile.plan}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenVideoReward}
          className="inline-flex items-center gap-2 px-5 py-3 bg-[#161124] text-[#A197B0] font-semibold text-sm rounded-xl transition-colors whitespace-nowrap shrink-0"
        >
          <PlayCircle className="w-4 h-4" />
          Rekonpans videyo poko aktive
        </button>
      </div>

      {/* 4 Subscription Plans Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {SUBSCRIPTION_PLANS.map((plan) => {
          const isSelected = selectedPlanId === plan.id;
          const isCurrent = userProfile.plan === plan.id;
          const htg = Math.round(plan.priceUsd * HTG_PER_USD);
          return (
            <button
              key={plan.id}
              type="button"
              onClick={() => setSelectedPlanId(plan.id)}
              className={`p-5 rounded-2xl border text-left flex flex-col justify-between transition-colors ${
                isSelected
                  ? plan.id === 'vip'
                    ? 'bg-[#1D1628] border-[#F5C451]'
                    : 'bg-[#1A132B] border-[#FF2E7E]'
                  : 'bg-[#120E1D] border-white/10 hover:border-white/25'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className={plan.id === 'vip' ? 'text-[#F5C451] font-medium' : 'text-[#A197B0]'}>
                    {plan.id === 'vip' ? 'Seri Eksklizif' : 'Abònman Mansyèl'}
                  </span>
                  {isCurrent && <span className="text-[#FF2E7E]">Plan Aktif</span>}
                </div>

                <div>
                  <h2 className="font-display text-2xl text-white flex items-center gap-1.5">
                    {plan.id === 'vip' && <Crown className="w-4 h-4 text-[#F5C451]" />}
                    {plan.name}
                  </h2>
                  <div className="mt-2">
                    <span className="font-mono-num text-2xl font-semibold text-white">
                      ${plan.priceUsd === 199.99 ? '199.99' : plan.priceUsd}
                    </span>
                    <span className="text-xs text-[#A197B0]"> / mwa</span>
                    <span className="block font-mono-num text-xs text-[#F5C451] mt-0.5">
                      {htg === 0 ? '0 HTG' : `~${htg.toLocaleString('en-US')} HTG`}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-[#C5BCD3] leading-relaxed">{plan.tagline}</p>

                <ul className="space-y-1.5 pt-2 border-t border-white/10 text-xs text-[#A197B0]">
                  {plan.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-[#FF2E7E] shrink-0 mt-0.5" />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5 pt-3 border-t border-white/10 font-mono-num text-xs text-white">
                {plan.creditsPerMonth.toLocaleString('en-US')} kr · ~
                {plan.approxMessages.toLocaleString('en-US')} mesaj
              </div>
            </button>
          );
        })}
      </div>

      {/* Checkout Panel + Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Local & Global Payment Checkout */}
        <form
          onSubmit={handleCheckout}
          className="lg:col-span-6 bg-[#120E1D] border border-white/10 rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-2xl text-white">
              Peman Lokal & Global — {selectedPlan.name}
            </h3>
            <span className="font-mono-num text-sm text-[#F5C451]">
              +{selectedPlan.creditsPerMonth.toLocaleString('en-US')} kr
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PAYMENT_METHODS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPaymentMethod(m.id)}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  paymentMethod === m.id
                    ? 'bg-[#FF2E7E]/15 border-[#FF2E7E] text-white'
                    : 'bg-[#0D0A16] border-white/10 text-[#A197B0] hover:text-white'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-medium">
                  {m.id === 'moncash' || m.id === 'natcash' ? (
                    <Smartphone className="w-3.5 h-3.5 text-[#F5C451]" />
                  ) : m.id === 'card' ? (
                    <CreditCard className="w-3.5 h-3.5 text-[#FF2E7E]" />
                  ) : (
                    <Wallet className="w-3.5 h-3.5 text-[#9D4EDD]" />
                  )}
                  <span className="truncate">{m.label}</span>
                </div>
                <span className="block text-[11px] text-[#8E83A3] mt-1 truncate">{m.region}</span>
              </button>
            ))}
          </div>

          {selectedPlan.priceUsd > 0 && (
            <div>
              <label className="block text-xs text-[#A197B0] mb-2">
                Nimewo {selectedMethod.label} / Referans Kont
              </label>
              <input
                type="text"
                value={accountInput}
                onChange={(e) => setAccountInput(e.target.value)}
                placeholder={selectedMethod.placeholder}
                required
                className="w-full bg-[#0D0A16] border border-white/15 focus:border-[#FF2E7E] rounded-lg px-4 py-2.5 text-sm text-white outline-none"
              />
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-[#A197B0] bg-[#0D0A16] border border-white/10 rounded-xl px-4 py-3">
            <span>Total pou peye (HTG / USD)</span>
            <span className="font-mono-num text-sm text-white">
              ${selectedPlan.priceUsd.toFixed(2)} USD · {htgEquiv.toLocaleString('en-US')} HTG
            </span>
          </div>

          <p className="text-xs text-amber-200/90">
            Peman pa aktive: plan peye ak kredi pa pral konfime jiskaske yon founisè peman verifye a konekte.
          </p>

          {receipt && (
            <div className="text-xs text-[#8EF0B8] bg-[#163626] border border-[#2C6B4B] rounded-lg px-4 py-3">
              {receipt}
            </div>
          )}
          {errorMsg && (
            <div className="text-xs text-[#FF8AA8] bg-[#FF2E7E]/15 border border-[#FF2E7E]/30 rounded-lg px-4 py-3">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#FF2E7E] hover:bg-[#e62570] disabled:opacity-60 text-white text-sm font-medium rounded-xl transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
            Peman poko disponib
          </button>
        </form>

        {/* Transaction Ledger */}
        <div className="lg:col-span-6 bg-[#120E1D] border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-2xl text-white">Istorik Kredi & Verifikasyon</h3>
            <span className="text-xs text-[#A197B0] font-mono-num">
              {transactions.length} tranzaksyon
            </span>
          </div>

          <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
            {transactions.length === 0 ? (
              <p className="text-sm text-[#A197B0] py-8 text-center">
                Pa gen tranzaksyon ankò. Voye yon mesaj 3D pou kòmanse.
              </p>
            ) : (
              transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#0D0A16] border border-white/8"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-white truncate">{tx.description}</p>
                    <p className="text-[11px] text-[#8E83A3] mt-0.5">
                      {tx.paymentMethod} · {tx.currencyAmount} ·{' '}
                      {tx.verified ? 'Verifye' : 'Pa verifye'}
                    </p>
                  </div>
                  <span
                    className={`font-mono-num text-sm shrink-0 ${
                      tx.amount >= 0 ? 'text-[#F5C451]' : 'text-[#FF8AA8]'
                    }`}
                  >
                    {tx.amount >= 0 ? `+${tx.amount.toFixed(2)}` : tx.amount.toFixed(2)} kr
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface MerchantVideoModalProps {
  open: boolean;
  onClose: () => void;
}

export function MerchantVideoModal({ open, onClose }: MerchantVideoModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="merchant-rewards-title"
        className="w-full max-w-lg space-y-5 rounded-2xl border border-white/15 bg-[#120E1D] p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs text-[#F5C451]">Kredi CUPIDON</p>
            <h2 id="merchant-rewards-title" className="mt-1 font-display text-2xl text-white">
              Rekonpans videyo poko aktive
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fèmen"
            className="rounded-lg p-2 text-[#A197B0] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="text-sm leading-relaxed text-[#C5BCD3]">
          Nou poko konekte yon founisè piblisite ki ka verifye videyo yo. Pou pwoteje kont ou,
          okenn kredi pa ajoute pou kounye a.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-xl bg-[#F5C451] px-4 py-3 text-sm font-semibold text-[#090710]"
        >
          Fèmen
        </button>
      </section>
    </div>
  );
}
