import { useEffect, useMemo, useState } from 'react';
import { BadgeCheck, Ban, Heart, Loader2, SlidersHorizontal, Sparkles } from 'lucide-react';
import { AVATAR_CATALOG, AVATAR_FAMILIES } from '../data/avatars';
import { blockDiscoveryProfileApi, rankDiscoveryApi } from '../services/api';
import type { AvatarSpec, DiscoveryMatch, UserProfileDoc } from '../types';

interface DiscoveryViewProps {
  userProfile: UserProfileDoc;
  onStartPrivateRoom: (avatar: AvatarSpec) => void;
  onOpenPlans: () => void;
}

export default function DiscoveryView({
  userProfile,
  onStartPrivateRoom,
  onOpenPlans,
}: DiscoveryViewProps) {
  const [familyId, setFamilyId] = useState('all');
  const [gender, setGender] = useState<'F' | 'M' | 'A' | 'all'>('all');
  const [matches, setMatches] = useState<DiscoveryMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [blockedId, setBlockedId] = useState('');
  const [notice, setNotice] = useState('');

  const familyName = useMemo(
    () => AVATAR_FAMILIES.find((family) => family.id === familyId)?.name,
    [familyId],
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    rankDiscoveryApi({
      userProfile,
      candidates: AVATAR_CATALOG,
      familyId,
      gender: gender === 'all' ? undefined : gender,
    })
      .then((response) => {
        if (!cancelled) setMatches(response.matches);
      })
      .catch((error) => {
        if (!cancelled) setNotice(error instanceof Error ? error.message : 'Dekouvèt la pa disponib.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [familyId, gender, userProfile]);

  const handleBlock = async (avatarId: string) => {
    setBlockedId(avatarId);
    setNotice('');
    try {
      await blockDiscoveryProfileApi({
        targetAvatarId: avatarId,
        reason: 'Mank konfyans oswa kontni endezirab',
      });
      setMatches((current) => current.filter((match) => match.avatar.id !== avatarId));
      setNotice('Profil la bloke pou 24 èdtan. Sak nou anrejistre pou sekirite.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Blokaj la echwe.');
    } finally {
      setBlockedId('');
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-7 flex flex-col gap-5 border-b border-white/10 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="mb-2 flex items-center gap-2 text-xs text-[#F5C451]">
            <Sparkles className="h-3.5 w-3.5" />
            Konpatibilite pèsonalite & vwa
          </p>
          <h1 className="font-display text-3xl text-white sm:text-4xl">Dekouvèt pou Rankontou</h1>
          <p className="mt-2 max-w-xl text-sm text-[#A197B0]">
            Yon lis pwòp, prive ak klase dapre pèsonalite, vibe ak atitid pou chak kontak.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenPlans}
          className="rounded-xl border border-[#F5C451]/30 px-4 py-2.5 text-xs text-[#F5C451] transition-colors hover:border-[#F5C451]"
        >
          Deplase Plan pou Pi Lwen
        </button>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-[#120E1D] p-3">
        <SlidersHorizontal className="h-4 w-4 text-[#FF2E7E]" />
        <label className="text-xs text-[#A197B0]" htmlFor="family-filter">Fanmi</label>
        <select
          id="family-filter"
          value={familyId}
          onChange={(event) => setFamilyId(event.target.value)}
          className="rounded-lg border border-white/10 bg-[#090710] px-3 py-2 text-xs text-white"
        >
          <option value="all">Tout fanmi</option>
          {AVATAR_FAMILIES.map((family) => (
            <option key={family.id} value={family.id}>{family.name}</option>
          ))}
        </select>
        <label className="ml-2 text-xs text-[#A197B0]" htmlFor="gender-filter">Ou cheche</label>
        <select
          id="gender-filter"
          value={gender}
          onChange={(event) => setGender(event.target.value as 'F' | 'M' | 'A' | 'all')}
          className="rounded-lg border border-white/10 bg-[#090710] px-3 py-2 text-xs text-white"
        >
          <option value="all">Tout</option>
          <option value="F">Famen</option>
          <option value="M">Gason</option>
          <option value="A">Nenpòt</option>
        </select>
        {familyName && <span className="ml-auto text-xs text-[#C5BCD3]">{familyName}</span>}
      </div>

      {notice && (
        <div className="mb-5 rounded-xl border border-[#FF2E7E]/25 bg-[#FF2E7E]/10 px-4 py-3 text-xs text-[#FF8AA8]">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-72 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#FF2E7E]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {matches.map((match) => (
            <article
              key={match.avatar.id}
              className="group rounded-2xl border border-white/10 bg-[#120E1D] p-4 transition-all hover:-translate-y-1 hover:border-[#FF2E7E]/40"
            >
              <div className="mb-4 flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className="h-12 w-12 rounded-full border border-white/15"
                    style={{
                      background: `linear-gradient(135deg, ${match.avatar.skinHex}, ${match.avatar.accentHex})`,
                    }}
                  />
                  <div>
                    <p className="font-medium text-white">
                      {match.avatar.displayName}
                      {match.verified && <BadgeCheck className="ml-1 inline h-3.5 w-3.5 text-[#4FC3F7]" />}
                    </p>
                    <p className="text-[11px] text-[#A197B0]">{match.avatar.familyName}</p>
                  </div>
                </div>
                <span className="rounded-full border border-[#F5C451]/25 bg-[#F5C451]/10 px-2 py-1 text-[11px] font-semibold text-[#F5C451]">
                  {match.compatibility}%
                </span>
              </div>

              <p className="mb-3 min-h-10 text-xs leading-relaxed text-[#C5CCE0]">
                {match.connectionReason}
              </p>
              <div className="mb-4 flex flex-wrap gap-1.5">
                {match.sharedTraits.slice(0, 3).map((trait) => (
                  <span key={trait} className="rounded-full bg-white/5 px-2 py-1 text-[10px] text-[#A197B0]">
                    {trait}
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onStartPrivateRoom(match.avatar)}
                  className="flex-1 rounded-lg bg-[#FF2E7E] px-3 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#e62570]"
                >
                  <Heart className="mr-1.5 inline h-3.5 w-3.5" />
                  Rankontre
                </button>
                <button
                  type="button"
                  onClick={() => handleBlock(match.avatar.id)}
                  disabled={blockedId === match.avatar.id}
                  aria-label={`Bloke ${match.avatar.displayName}`}
                  className="rounded-lg border border-white/10 p-2.5 text-[#A197B0] transition-colors hover:border-[#FF2E7E]/40 hover:text-[#FF8AA8] disabled:opacity-50"
                >
                  {blockedId === match.avatar.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Ban className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
