import { useEffect, useRef, useState } from 'react';
import {
  Check,
  CreditCard,
  Crown,
  Loader2,
  PlayCircle,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import {
  checkoutPlanApi,
  startMerchantVideoApi,
  verifyMerchantVideoApi,
} from '../services/api';
import {
  HTG_PER_USD,
  SUBSCRIPTION_PLANS,
  VIDEO_REWARD_CREDITS,
  type CreditTransactionDoc,
  type PaymentMethodId,
  type SubscriptionPlanId,
  type UserProfileDoc,
} from '../types';

interface BillingViewProps {
  userProfile: UserProfileDoc;
  transactions: CreditTransactionDoc[];
  onPlanUpgraded: (
    planId: SubscriptionPlanId,
    creditsGranted: number,
    paymentMethod: string,
    currencyDisplay: string,
    reference: string,
  ) => Promise<void>;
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
  onPlanUpgraded,
  onOpenVideoReward,
}: BillingViewProps) {
  const [selectedPlanId, setSelectedPlanId] = useState<SubscriptionPlanId>(
    userProfile.plan === 'free' ? 'pro' : userProfile.plan,
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>('moncash');
  const [accountInput, setAccountInput] = useState('');
  const [processing, setProcessing] = useState(false);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const selectedPlan =
    SUBSCRIPTION_PLANS.find((p) => p.id === selectedPlanId) || SUBSCRIPTION_PLANS[1];
  const selectedMethod =
    PAYMENT_METHODS.find((m) => m.id === paymentMethod) || PAYMENT_METHODS[0];
  const htgEquiv = Math.round(selectedPlan.priceUsd * HTG_PER_USD);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setProcessing(true);
    setErrorMsg('');
    setReceipt(null);
    try {
      const res = await checkoutPlanApi({
        planId: selectedPlan.id,
        paymentMethod,
        phoneOrWallet: accountInput.trim() || selectedMethod.label,
      });
      await onPlanUpgraded(
        res.planId,
        res.creditsGranted,
        res.paymentMethod,
        res.currencyDisplay,
        res.reference,
      );
      setReceipt(
        `Plan ${res.planName} aktive (${res.reference}) · +${res.creditsGranted.toLocaleString('en-US')} kr ajoute nan balans ou.`,
      );
      setAccountInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erè pandan peman an.');
    } finally {
      setProcessing(false);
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
          className="inline-flex items-center gap-2 px-5 py-3 bg-[#F5C451] hover:bg-[#e5b33e] text-[#090710] font-semibold text-sm rounded-xl transition-colors whitespace-nowrap shrink-0"
        >
          <PlayCircle className="w-4 h-4" />
          Gade Videyo Machann (+{VIDEO_REWARD_CREDITS.toFixed(2)} kr)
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
            disabled={processing}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#FF2E7E] hover:bg-[#e62570] disabled:opacity-60 text-white text-sm font-medium rounded-xl transition-colors"
          >
            {processing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Verifikasyon peman...
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                Konfime {selectedPlan.name} ({selectedPlan.creditsPerMonth.toLocaleString('en-US')} kr)
              </>
            )}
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
                Pa gen tranzaksyon ankò. Voye yon mesaj 3D oswa gade yon videyo machann (+5 kr).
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

/* ============================================================================
 * Server-Verified Merchant Reward Video Modal (+5.00 kr ONLY at 100% watched)
 * ============================================================================ */
interface MerchantVideoModalProps {
  open: boolean;
  onClose: () => void;
  onRewardVerified: (creditsAdded: number, verificationCode: string) => Promise<void>;
}

const SPONSORS = [
  {
    id: 'resort-caribbean',
    brand: 'Villa Soleil Karayib',
    headline: 'Refij prive anlè lanmè a — rezèvasyon VIP sèlman.',
    image: '/src/assets/images/cupidon_sponsor_resort_1797698734221.jpg',
  },
  {
    id: 'parfum-obsidian',
    brand: 'Maison Minuit Noir',
    headline: 'Parfen velvet obsidian & lò 24 kara — edisyon limite.',
    image: '/src/assets/images/cupidon_sponsor_parfum_1797698733285.jpg',
  },
];

export function MerchantVideoModal({
  open,
  onClose,
  onRewardVerified,
}: MerchantVideoModalProps) {
  const [sponsorIdx, setSponsorIdx] = useState(0);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [durationSec, setDurationSec] = useState(10);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [status, setStatus] = useState<'idle' | 'playing' | 'verifying' | 'rewarded' | 'skipped'>(
    'idle',
  );
  const [resultMsg, setResultMsg] = useState('');
  const timerRef = useRef<number | null>(null);

  const sponsor = SPONSORS[sponsorIdx];
  const watchedPercent = Math.min(100, Math.round((elapsedSec / durationSec) * 100));

  useEffect(() => {
    if (!open) {
      if (timerRef.current) clearInterval(timerRef.current);
      setStatus('idle');
      setElapsedSec(0);
      setSessionId(null);
      setResultMsg('');
    }
  }, [open]);

  if (!open) return null;

  const startWatch = async () => {
    setResultMsg('');
    setElapsedSec(0);
    setStatus('playing');
    try {
      const started = await startMerchantVideoApi(sponsor.id);
      setSessionId(started.sessionId);
      setDurationSec(started.durationSec);
      const startTime = Date.now();

      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = window.setInterval(async () => {
        const sec = (Date.now() - startTime) / 1000;
        if (sec >= started.durationSec) {
          if (timerRef.current) clearInterval(timerRef.current);
          setElapsedSec(started.durationSec);
          setStatus('verifying');
          try {
            const ver = await verifyMerchantVideoApi(started.sessionId, 100);
            if (ver.server_verified && ver.reward_credits === VIDEO_REWARD_CREDITS) {
              await onRewardVerified(ver.reward_credits, ver.verification_code || 'SERVER-OK');
              setStatus('rewarded');
              setResultMsg(
                `Sèvè verifye 100% (${ver.verification_code}) · +${ver.reward_credits.toFixed(2)} kr ajoute nan balans ou!`,
              );
              setSponsorIdx((i) => (i + 1) % SPONSORS.length);
            } else {
              setStatus('skipped');
              setResultMsg(ver.reason || 'Verifikasyon sèvè a refize rekonpans lan (0.00 kr).');
            }
          } catch {
            setStatus('skipped');
            setResultMsg('Erè verifikasyon sèvè.');
          }
        } else {
          setElapsedSec(sec);
        }
      }, 150);
    } catch (err) {
      setStatus('idle');
      setResultMsg(err instanceof Error ? err.message : 'Erè demaraj videyo a.');
    }
  };

  const handleEarlyClose = async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (status === 'playing' && sessionId && watchedPercent < 100) {
      // Strictly report incomplete watch -> server returns 0 kr
      await verifyMerchantVideoApi(sessionId, watchedPercent).catch(() => {});
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="max-w-xl w-full bg-[#120E1D] border border-white/15 rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <p className="text-xs text-[#F5C451]">Rekonpans Videyo Machann · Verifye pa Sèvè</p>
            <h2 className="font-display text-2xl text-white">Gade 100% pou +5.00 kr</h2>
          </div>
          <button
            type="button"
            onClick={handleEarlyClose}
            aria-label="Fèmen"
            className="p-2 text-[#A197B0] hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Luxury Sponsor Commercial Frame */}
        <div className="relative aspect-video bg-[#090710] overflow-hidden">
          <img
            src={sponsor.image}
            alt={sponsor.brand}
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover transition-transform duration-[10000ms] ease-linear ${
              status === 'playing' ? 'scale-110' : 'scale-100'
            }`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
          <div className="absolute bottom-5 left-5 right-5 space-y-2">
            <p className="text-xs text-[#F5C451]">{sponsor.brand}</p>
            <p className="font-display text-2xl text-white">{sponsor.headline}</p>
            {/* Non-skippable progress bar */}
            <div className="pt-2 space-y-1">
              <div className="w-full h-1.5 bg-white/20 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#F5C451] transition-all duration-150"
                  style={{ width: `${watchedPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono-num text-[#D5CCE0]">
                <span>{watchedPercent}% gade</span>
                <span>
                  {status === 'playing'
                    ? `${Math.max(0, Math.ceil(durationSec - elapsedSec))}s ki rete (pa sote)`
                    : status === 'rewarded'
                      ? 'server_verified: true'
                      : 'Nenpòt skip/sòti = 0.00 kr'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {resultMsg && (
            <div
              className={`text-xs rounded-lg px-4 py-3 border ${
                status === 'rewarded'
                  ? 'bg-[#163626] border-[#2C6B4B] text-[#8EF0B8]'
                  : 'bg-[#FF2E7E]/15 border-[#FF2E7E]/30 text-[#FF8AA8]'
              }`}
            >
              {resultMsg}
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleEarlyClose}
              className="px-4 py-2.5 text-xs text-[#A197B0] hover:text-white transition-colors"
            >
              {status === 'playing' ? 'Sòti Kounye a (0.00 kr)' : 'Fèmen'}
            </button>

            {status === 'idle' || status === 'rewarded' || status === 'skipped' ? (
              <button
                type="button"
                onClick={startWatch}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#F5C451] hover:bg-[#e5b33e] text-[#090710] font-semibold text-sm rounded-xl transition-colors"
              >
                <PlayCircle className="w-4 h-4" />
                {status === 'rewarded' ? 'Gade yon Lòt Videyo (+5 kr)' : 'Kòmanse Videyo a (+5.00 kr)'}
              </button>
            ) : (
              <span className="inline-flex items-center gap-2 text-xs text-[#F5C451]">
                <Loader2 className="w-4 h-4 animate-spin" />
                {status === 'verifying' ? 'Verifikasyon sèvè...' : 'Ap gade... pa fèmen fenèt la'}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
