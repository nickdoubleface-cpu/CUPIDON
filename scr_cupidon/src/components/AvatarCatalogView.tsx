import { useMemo, useState } from 'react';
import { Crown, Lock, MessageSquareHeart, Search, UserCheck } from 'lucide-react';
import { AVATAR_CATALOG, AVATAR_FAMILIES } from '../data/avatars';
import type { AvatarSpec, GenderCode, SubscriptionPlanId } from '../types';
import AvatarStage3D from './AvatarStage3D';

interface AvatarCatalogViewProps {
  currentUserAvatarId: string;
  userPlan: SubscriptionPlanId;
  onStartPrivateRoom: (avatar: AvatarSpec) => void;
  onAdoptAvatar: (avatar: AvatarSpec) => Promise<void>;
  onOpenPlans: () => void;
}

export default function AvatarCatalogView({
  currentUserAvatarId,
  userPlan,
  onStartPrivateRoom,
  onAdoptAvatar,
  onOpenPlans,
}: AvatarCatalogViewProps) {
  const [familyFilter, setFamilyFilter] = useState<string>('all');
  const [genderFilter, setGenderFilter] = useState<'all' | GenderCode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewAvatar, setPreviewAvatar] = useState<AvatarSpec>(AVATAR_CATALOG[0]);
  const [adopting, setAdopting] = useState(false);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return AVATAR_CATALOG.filter((av) => {
      if (familyFilter !== 'all' && av.familyId !== familyFilter) return false;
      if (genderFilter !== 'all' && av.gender !== genderFilter) return false;
      if (
        q &&
        !av.id.toLowerCase().includes(q) &&
        !av.displayName.toLowerCase().includes(q) &&
        !av.description.toLowerCase().includes(q) &&
        !av.familyName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [familyFilter, genderFilter, searchQuery]);

  const isLockedVip = previewAvatar.isVip && userPlan !== 'vip';

  const handleAdopt = async () => {
    if (isLockedVip) {
      onOpenPlans();
      return;
    }
    setAdopting(true);
    try {
      await onAdoptAvatar(previewAvatar);
    } finally {
      setAdopting(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left 7 Cols: Filters + 100-Avatar Grid */}
      <div className="lg:col-span-7 space-y-6">
        <div className="space-y-1.5">
          <p className="text-xs text-[#F5C451]">10 Fanmi Estetik · CUP-001 a CUP-100</p>
          <h1 className="font-display text-3xl sm:text-4xl text-white">
            Katalòg 100 Avatar 3D
          </h1>
          <p className="text-sm text-[#A197B0]">
            Chak avatar gen silwèt PBR 3D pa l, vwa emosyonèl li, ak matris pèsonalite baz li.
          </p>
        </div>

        {/* Search + Gender segmented filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#A197B0] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Chèche CUP-021, Velvet, locs, VIP..."
              className="w-full bg-[#120E1D] border border-white/10 focus:border-[#FF2E7E] rounded-lg pl-10 pr-4 py-2.5 text-sm text-white outline-none"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#120E1D] border border-white/10 rounded-lg shrink-0">
            {(
              [
                ['all', 'Tout'],
                ['F', 'Fanm'],
                ['M', 'Gason'],
                ['A', 'Androjin'],
              ] as const
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => setGenderFilter(code)}
                className={`px-3 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap ${
                  genderFilter === code
                    ? 'bg-[#FF2E7E] text-white font-medium'
                    : 'text-[#A197B0] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* 10 Family filter strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFamilyFilter('all')}
            className={`px-3 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              familyFilter === 'all'
                ? 'bg-white text-[#090710] border-white font-medium'
                : 'bg-[#120E1D] border-white/10 text-[#A197B0] hover:text-white'
            }`}
          >
            Tout (100)
          </button>
          {AVATAR_FAMILIES.map((fam) => {
            const active = familyFilter === fam.id;
            return (
              <button
                key={fam.id}
                type="button"
                onClick={() => setFamilyFilter(fam.id)}
                className={`px-3 py-1.5 text-xs rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? fam.isVip
                      ? 'bg-[#F5C451] text-[#090710] border-[#F5C451] font-medium'
                      : 'bg-[#FF2E7E] text-white border-[#FF2E7E] font-medium'
                    : 'bg-[#120E1D] border-white/10 text-[#A197B0] hover:text-white'
                }`}
              >
                {fam.index}. {fam.name}
              </button>
            );
          })}
        </div>

        {/* Avatar Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[640px] overflow-y-auto pr-1">
          {filtered.map((av) => {
            const isSelected = previewAvatar.id === av.id;
            const isMine = currentUserAvatarId === av.id;
            return (
              <button
                key={av.id}
                type="button"
                onClick={() => setPreviewAvatar(av)}
                className={`p-4 rounded-xl border text-left transition-colors ${
                  isSelected
                    ? 'bg-[#1A132B] border-[#FF2E7E]'
                    : 'bg-[#120E1D] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#A197B0]">
                  <span className="font-mono-num text-[#F5C451]">{av.id}</span>
                  <span>
                    {av.familyName}
                    {av.isVip ? ' · VIP' : ''}
                    {isMine ? ' · Avatar Ou' : ''}
                  </span>
                </div>
                <h3 className="font-display text-xl text-white mt-1">{av.displayName}</h3>
                <p className="text-xs text-[#B8AEC7] mt-1 leading-relaxed line-clamp-2">
                  {av.description}
                </p>
                <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#8A7F9E]">
                  <span>{av.blurredZone}</span>
                  <span className="font-mono-num">
                    S:{av.baseSensuel} · J:{av.baseJaloux}
                  </span>
                </div>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="col-span-full py-12 text-center text-sm text-[#A197B0] bg-[#120E1D] border border-white/10 rounded-xl">
              Pa gen okenn avatar ki koresponn ak rechèch ou a.
            </div>
          )}
        </div>
      </div>

      {/* Right 5 Cols: Live 3D Couture Preview Panel */}
      <div className="lg:col-span-5 lg:sticky lg:top-20 bg-[#120E1D] border border-white/10 rounded-2xl overflow-hidden">
        <div className="h-[380px] sm:h-[420px] relative bg-[#090710]">
          <AvatarStage3D
            avatar={previewAvatar}
            emotion={previewAvatar.baseJaloux > 75 ? 'jaloux' : 'sensuel'}
            jealousyLevel={previewAvatar.baseJaloux}
            sensuel={previewAvatar.baseSensuel}
            humour={previewAvatar.baseHumour}
            timide={previewAvatar.baseTimide}
            interactiveOrbit
            className="w-full h-full"
          />
          {previewAvatar.isVip && (
            <div className="absolute top-4 right-4 inline-flex items-center gap-1.5 px-3 py-1 bg-[#090710]/90 border border-[#F5C451]/50 rounded-lg text-xs text-[#F5C451]">
              <Crown className="w-3.5 h-3.5" />
              Légende VIP
            </div>
          )}
        </div>

        <div className="p-6 space-y-5">
          <div>
            <p className="text-xs text-[#A197B0]">
              {previewAvatar.id} · {previewAvatar.familyName} · {previewAvatar.blurredZone}
            </p>
            <h2 className="font-display text-3xl text-white mt-0.5">{previewAvatar.displayName}</h2>
            <p className="text-sm text-[#C8BFD6] mt-2 leading-relaxed">
              {previewAvatar.description}
            </p>
          </div>

          <div className="grid grid-cols-4 gap-2 pt-2 border-t border-white/10 text-center">
            {[
              ['Sensuel', previewAvatar.baseSensuel],
              ['Jaloux', previewAvatar.baseJaloux],
              ['Humour', previewAvatar.baseHumour],
              ['Timide', previewAvatar.baseTimide],
            ].map(([lbl, val]) => (
              <div key={String(lbl)}>
                <span className="block text-[11px] text-[#A197B0]">{lbl}</span>
                <span className="font-mono-num text-sm text-white">{val}%</span>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={() =>
                isLockedVip ? onOpenPlans() : onStartPrivateRoom(previewAvatar)
              }
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#FF2E7E] hover:bg-[#e62570] text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
            >
              {isLockedVip ? (
                <>
                  <Lock className="w-4 h-4" />
                  Debloke ak Plan VIP
                </>
              ) : (
                <>
                  <MessageSquareHeart className="w-4 h-4" />
                  Chanm Prive 3D
                </>
              )}
            </button>

            <button
              type="button"
              disabled={adopting || currentUserAvatarId === previewAvatar.id}
              onClick={handleAdopt}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1B152A] hover:bg-[#241C38] disabled:opacity-50 border border-white/12 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
            >
              <UserCheck className="w-4 h-4 text-[#F5C451]" />
              {currentUserAvatarId === previewAvatar.id ? 'Avatar Aktif' : 'Adopte Avatar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
