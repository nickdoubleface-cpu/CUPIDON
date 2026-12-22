import { useEffect, useState } from 'react';
import { Save, ShieldCheck } from 'lucide-react';
import { AI_PLAN_TIERS } from '../data/aiPlans';
import {
  applyAvatarCatalogOverrides,
  AVATAR_CATALOG,
  getAvatarById,
  isValidAvatarSpec,
} from '../data/avatars';
import { saveAvatarCatalogApi } from '../services/api';
import type { AvatarSpec } from '../types';

export default function AdminAvatarEditor({
  onCatalogUpdated,
}: {
  onCatalogUpdated: () => void;
}) {
  const [selectedId, setSelectedId] = useState(AVATAR_CATALOG[0].id);
  const [draft, setDraft] = useState(() =>
    JSON.stringify(AVATAR_CATALOG[0], null, 2),
  );
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    setDraft(JSON.stringify(getAvatarById(selectedId), null, 2));
    setErrorMessage('');
    setSuccessMessage('');
  }, [selectedId]);

  const saveAvatar = async () => {
    setSaving(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const parsed: unknown = JSON.parse(draft);
      if (!isValidAvatarSpec(parsed, selectedId)) {
        throw new Error('Konfigirasyon an pa valab oswa ID avatar la diferan ak seleksyon an.');
      }
      const saved: AvatarSpec = await saveAvatarCatalogApi(parsed);
      applyAvatarCatalogOverrides([
        ...AVATAR_CATALOG.filter((avatar) => avatar.id !== saved.id),
        saved,
      ]);
      setDraft(JSON.stringify(saved, null, 2));
      onCatalogUpdated();
      setSuccessMessage(`${saved.id} sove. Modèl 3D ekstèn dwe sèvi ak yon adrès HTTPS.`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Sèvè a pa t kapab sove avatar la.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 text-white sm:px-6">
      <header className="flex items-start gap-3">
        <ShieldCheck className="mt-1 h-6 w-6 shrink-0 text-[#F5C451]" />
        <div>
          <h1 className="font-display text-3xl">Administrasyon avatar</h1>
          <p className="mt-1 text-sm text-[#A197B0]">
            Modifikasyon sa yo aplike nan katalòg pataje a. Sèvè a verifye kont super-admin lan anvan li sove.
          </p>
        </div>
      </header>

      <section className="rounded-xl border border-white/10 bg-[#120E1D] p-4">
        <h2 className="text-sm font-semibold">Nivo IA pa abònman</h2>
        <p className="mt-1 text-xs text-[#A197B0]">
          Menm motè IA sèvi ak tout avatar yo; plan an ajiste pwofondè repons ak kantite kontèks, se pa yon nòt IQ.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Object.entries(AI_PLAN_TIERS).map(([plan, tier]) => (
            <div key={plan} className="rounded-lg border border-white/10 bg-[#090710] p-3">
              <p className="text-sm font-medium capitalize">{plan} · {tier.label}</p>
              <p className="mt-1 text-xs text-[#A197B0]">{tier.contextMessages} mesaj kontèks</p>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">{tier.responseGuidance}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3 rounded-xl border border-white/10 bg-[#120E1D] p-4">
        <label htmlFor="admin-avatar" className="block text-xs text-[#A197B0]">
          Avatar pou modifye
        </label>
        <select
          id="admin-avatar"
          value={selectedId}
          onChange={(event) => setSelectedId(event.target.value)}
          className="w-full rounded-lg border border-white/10 bg-[#090710] px-3 py-2 text-sm"
        >
          {AVATAR_CATALOG.map((avatar) => (
            <option key={avatar.id} value={avatar.id}>
              {avatar.id} · {avatar.displayName}
            </option>
          ))}
        </select>
        <label htmlFor="admin-avatar-json" className="block text-xs text-[#A197B0]">
          Konfigirasyon konplè an JSON
        </label>
        <textarea
          id="admin-avatar-json"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          spellCheck={false}
          rows={28}
          className="w-full rounded-lg border border-white/10 bg-[#090710] p-3 font-mono text-xs leading-relaxed text-slate-200"
        />
        <p className="text-xs text-[#8E83A3]">
          Ou ka ajiste aparans, rig-vibe, vwa ak pèsonalite. Mete `modelUrl` sou yon URL HTTPS pou yon GLB/GLTF/VRM.
        </p>
        {errorMessage && (
          <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {errorMessage}
          </p>
        )}
        {successMessage && (
          <p role="status" className="rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
            {successMessage}
          </p>
        )}
        <button
          type="button"
          onClick={saveAvatar}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg border border-[#F5C451]/40 bg-[#F5C451]/15 px-4 py-2 text-sm text-[#FFE7A3] disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Ap sove...' : 'Sove modifikasyon yo'}
        </button>
      </section>
    </main>
  );
}
