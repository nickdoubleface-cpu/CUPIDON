import { useMemo, useState } from 'react';
import {
  Bell,
  ChevronDown,
  ChevronUp,
  Compass,
  Loader2,
  Lock,
  MessageSquareHeart,
  PlayCircle,
  Radio,
  SlidersHorizontal,
} from 'lucide-react';
import { AVATAR_CATALOG, AVATAR_FAMILIES } from '../data/avatars';
import { triggerAutonomousReportApi } from '../services/api';
import {
  MESSAGE_COST_TOTAL,
  type AutonomousReportDoc,
  type AvatarSpec,
  type PrivateRoomDoc,
  type RadarStatus,
  type UserProfileDoc,
} from '../types';
import RadarWorld3D from './RadarWorld3D';

interface RadarHomeViewProps {
  userProfile: UserProfileDoc;
  rooms: PrivateRoomDoc[];
  reports: AutonomousReportDoc[];
  onStartPrivateRoom: (avatar: AvatarSpec) => void;
  onChangeRadarStatus: (status: RadarStatus) => Promise<void>;
  onAutonomousReportCreated: (report: {
    contactAvatarId: string;
    contactName: string;
    peakEmotion: string;
    summary: string;
    recommendedAction: string;
    creditsUsed: number;
  }) => Promise<void>;
  onMarkReportRead: (reportId: string) => Promise<void>;
  onOpenRitualEdit: () => void;
  onOpenVideoReward: () => void;
}

export default function RadarHomeView({
  userProfile,
  rooms,
  reports,
  onStartPrivateRoom,
  onChangeRadarStatus,
  onAutonomousReportCreated,
  onMarkReportRead,
  onOpenRitualEdit,
  onOpenVideoReward,
}: RadarHomeViewProps) {
  const [familyFilter, setFamilyFilter] = useState<string>('all');
  const [selectedAvatar, setSelectedAvatar] = useState<AvatarSpec>(AVATAR_CATALOG[0]);
  const [dockOpen, setDockOpen] = useState(true);
  const [reportsDrawerOpen, setReportsDrawerOpen] = useState(false);
  const [runningAuto, setRunningAuto] = useState(false);
  const [autoError, setAutoError] = useState('');

  const visibleAvatars = useMemo(() => {
    if (familyFilter === 'all') return AVATAR_CATALOG;
    return AVATAR_CATALOG.filter((a) => a.familyId === familyFilter);
  }, [familyFilter]);

  const unreadReports = reports.filter((r) => !r.read).length;
  const lowCredits = userProfile.credits < MESSAGE_COST_TOTAL;

  const handleRunAutonomousEncounter = async () => {
    if (lowCredits) {
      setAutoError(
        'Balans ou anba 1.55 kr. Mòd Otonòm nan an poz otomatikman. Gade yon Videyo Machann (+5.00 kr).',
      );
      return;
    }
    setRunningAuto(true);
    setAutoError('');
    try {
      const target = selectedAvatar || AVATAR_CATALOG[0];
      const rep = await triggerAutonomousReportApi({
        credits: userProfile.credits,
        userProfile,
        targetAvatar: target,
      });
      await onAutonomousReportCreated(rep);
      setReportsDrawerOpen(true);
    } catch (err) {
      setAutoError(err instanceof Error ? err.message : 'Erè nan Mòd Otonòm nan.');
    } finally {
      setRunningAuto(false);
    }
  };

  return (
    <div className="relative h-[calc(100vh-64px)] w-full bg-[#090710] overflow-hidden flex flex-col">
      {/* Full-Viewport 3D Dark-Mode Radar Canvas */}
      <div className="absolute inset-0">
        <RadarWorld3D
          avatars={visibleAvatars}
          selectedAvatarId={selectedAvatar?.id || null}
          onSelectAvatar={(av) => {
            setSelectedAvatar(av);
            setDockOpen(true);
          }}
          userRadarStatus={userProfile.autonomousPaused ? 'ghost' : userProfile.radarVisibility}
          className="w-full h-full"
        />
      </div>

      {/* Top Overlay: Quiet Radar Legend + Autonomous Reports Trigger (NO backdrop-blur over WebGL) */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 pt-4 pointer-events-none">
        <div className="pointer-events-auto bg-[#0E0A18]/92 border border-white/10 rounded-xl px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs text-[#A197B0]">
            <Compass className="w-3.5 h-3.5 text-[#F5C451]" />
            <span>Rada 3D · Zòn GPS Floute</span>
            <span aria-hidden="true">·</span>
            <span className="text-white">{userProfile.blurredZone}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#C5BCD3]">
            <span>
              <strong className="text-[#FF2E7E]">Woz</strong> Online
            </span>
            <span>
              <strong className="text-[#F5C451]">Lò</strong> Mòd Otonòm
            </span>
            <span>
              <strong className="text-[#9D4EDD]">Vyolèt</strong> Chanm Prive
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenRitualEdit}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0E0A18]/92 border border-white/10 hover:border-white/25 rounded-lg text-xs text-[#D5CCE0] hover:text-white transition-colors whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#FF2E7E]" />
            <span>Nanm Avatar Mwen</span>
          </button>

          <button
            type="button"
            onClick={() => setReportsDrawerOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0E0A18]/92 border rounded-lg text-xs transition-colors whitespace-nowrap ${
              reportsDrawerOpen || unreadReports > 0
                ? 'border-[#F5C451] text-[#F5C451]'
                : 'border-white/10 text-[#D5CCE0] hover:text-white'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Rapò Otonòm ({reports.length})</span>
          </button>
        </div>
      </div>

      {/* Autonomous Reconnect Reports Panel (Expandable) */}
      {reportsDrawerOpen && (
        <div className="relative z-20 mx-4 sm:mx-6 mt-3 max-w-md ml-auto bg-[#0E0A18]/96 border border-[#F5C451]/35 rounded-2xl p-5 space-y-4 max-h-[60vh] overflow-y-auto">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-[#F5C451]">Rapò Koneksyon Mòd Otonòm</p>
              <h2 className="font-display text-2xl text-white">Aktivite Avatar Ou</h2>
            </div>
            <button
              type="button"
              onClick={() => setReportsDrawerOpen(false)}
              className="text-xs text-[#A197B0] hover:text-white"
            >
              Fèmen
            </button>
          </div>

          {userProfile.autonomousPaused && (
            <div className="p-3 rounded-xl bg-[#FF2E7E]/15 border border-[#FF2E7E]/30 text-xs text-[#FF8AA8] flex items-center justify-between gap-3">
              <span>Mòd Otonòm nan an poz (balans &lt; 1.55 kr).</span>
              <button
                type="button"
                onClick={onOpenVideoReward}
                className="px-2.5 py-1 bg-[#F5C451] text-[#090710] font-semibold rounded-md whitespace-nowrap"
              >
                +5.00 kr
              </button>
            </div>
          )}

          {reports.length === 0 ? (
            <p className="text-xs text-[#A197B0] leading-relaxed">
              Poko gen rapò otonòm. Chwazi yon pin sou Rada 3D a epi klike &ldquo;Rankont
              Otonòm&rdquo; pou avatar ou a fè yon premye kontak pou ou.
            </p>
          ) : (
            <div className="space-y-3">
              {reports.map((rep) => {
                const targetAv = AVATAR_CATALOG.find((a) => a.id === rep.contactAvatarId);
                return (
                  <div
                    key={rep.id}
                    className="p-3.5 rounded-xl bg-[#161124] border border-white/10 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-white">
                        {rep.contactName}{' '}
                        <span className="font-mono-num text-[#F5C451]">
                          ({rep.contactAvatarId})
                        </span>
                      </span>
                      <span className="text-[#FF2E7E] capitalize">Pik: {rep.peakEmotion}</span>
                    </div>
                    <p className="text-xs text-[#D5CCE0] leading-relaxed">{rep.summary}</p>
                    <p className="text-[11px] text-[#F5C451]">
                      Aksyon rekòmande: {rep.recommendedAction}
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="font-mono-num text-[11px] text-[#8E83A3]">
                        Kout: {rep.creditsUsed.toFixed(2)} kr
                      </span>
                      <div className="flex items-center gap-2">
                        {!rep.read && (
                          <button
                            type="button"
                            onClick={() => onMarkReportRead(rep.id)}
                            className="text-[11px] text-[#A197B0] hover:text-white"
                          >
                            Make li
                          </button>
                        )}
                        {targetAv && (
                          <button
                            type="button"
                            onClick={() => onStartPrivateRoom(targetAv)}
                            className="px-2.5 py-1 bg-[#FF2E7E] text-white text-[11px] font-medium rounded-md hover:bg-[#e62570]"
                          >
                            Ouvri Chanm 3D
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Open center viewport */}
      <div className="flex-1 pointer-events-none" />

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="relative z-10 w-full max-w-4xl mx-auto px-3 sm:px-4 pb-4">
        <div className="flex justify-center mb-1.5">
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#0E0A18]/92 border border-white/10 rounded-lg text-[11px] text-[#A197B0] hover:text-white transition-colors"
          >
            {dockOpen ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                Kache Panèl Rada a
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                Montre Kontak & Kontwòl Rada
              </>
            )}
          </button>
        </div>

        {dockOpen && (
          <div className="bg-[#0E0A18]/95 border border-white/12 rounded-2xl p-4 sm:p-5 space-y-4">
            {/* Selected 3D Pin Contact Summary + Actions */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#A197B0]">
                  <span className="font-mono-num text-[#F5C451]">{selectedAvatar.id}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedAvatar.familyName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedAvatar.blurredZone}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      selectedAvatar.radarStatus === 'autonomous'
                        ? 'text-[#F5C451]'
                        : selectedAvatar.radarStatus === 'private'
                          ? 'text-[#9D4EDD]'
                          : 'text-[#FF2E7E]'
                    }
                  >
                    {selectedAvatar.radarStatus === 'autonomous'
                      ? 'Mòd Otonòm'
                      : selectedAvatar.radarStatus === 'private'
                        ? 'Chanm Prive'
                        : 'Online'}
                  </span>
                </div>
                <h2 className="font-display text-2xl text-white truncate">
                  {selectedAvatar.displayName}
                </h2>
                <p className="text-xs text-[#C5BCD3] line-clamp-1">{selectedAvatar.description}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onStartPrivateRoom(selectedAvatar)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#FF2E7E] hover:bg-[#e62570] text-white text-xs font-medium rounded-xl transition-colors whitespace-nowrap"
                >
                  <MessageSquareHeart className="w-4 h-4" />
                  Ouvri Chanm Prive 3D
                </button>

                <button
                  type="button"
                  disabled={runningAuto}
                  onClick={handleRunAutonomousEncounter}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-[#1B152A] hover:bg-[#241C38] border border-[#F5C451]/35 text-[#F5C451] text-xs font-medium rounded-xl transition-colors whitespace-nowrap"
                >
                  {runningAuto ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Radio className="w-3.5 h-3.5" />
                  )}
                  Rankont Otonòm (1.55 kr)
                </button>
              </div>
            </div>

            {autoError && (
              <div className="flex items-center justify-between gap-3 text-xs text-[#FF8AA8] bg-[#FF2E7E]/15 border border-[#FF2E7E]/30 rounded-lg px-3.5 py-2">
                <span>{autoError}</span>
                {lowCredits && (
                  <button
                    type="button"
                    onClick={onOpenVideoReward}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#F5C451] text-[#090710] font-semibold rounded-md whitespace-nowrap"
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    +5.00 kr
                  </button>
                )}
              </div>
            )}

            {/* Bottom Row: Family Filter + User Radar Visibility + Active Private Rooms */}
            <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                <span className="text-[11px] text-[#8E83A3] whitespace-nowrap">Fanmi:</span>
                <select
                  value={familyFilter}
                  onChange={(e) => {
                    const nextFam = e.target.value;
                    setFamilyFilter(nextFam);
                    const first =
                      nextFam === 'all'
                        ? AVATAR_CATALOG[0]
                        : AVATAR_CATALOG.find((a) => a.familyId === nextFam);
                    if (first) setSelectedAvatar(first);
                  }}
                  className="bg-[#161124] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none"
                >
                  <option value="all">Tout 10 Fanmi yo (100 Avatar)</option>
                  {AVATAR_FAMILIES.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.index}. {f.name}
                    </option>
                  ))}
                </select>

                {rooms.length > 0 && (
                  <div className="flex items-center gap-1.5 pl-2 border-l border-white/10">
                    <Lock className="w-3 h-3 text-[#9D4EDD] shrink-0" />
                    <span className="text-[11px] text-[#A197B0] whitespace-nowrap">
                      {rooms.length} chanm prive
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[11px] text-[#8E83A3] whitespace-nowrap">Estati Ou:</span>
                {(
                  [
                    ['online', 'Online'],
                    ['autonomous', 'Otonòm'],
                    ['private', 'Prive'],
                  ] as const
                ).map(([st, lbl]) => {
                  const active =
                    !userProfile.autonomousPaused && userProfile.radarVisibility === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      disabled={st === 'autonomous' && lowCredits}
                      onClick={() => onChangeRadarStatus(st)}
                      className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap disabled:opacity-40 ${
                        active
                          ? st === 'autonomous'
                            ? 'bg-[#F5C451] text-[#090710] font-medium'
                            : st === 'private'
                              ? 'bg-[#9D4EDD] text-white font-medium'
                              : 'bg-[#FF2E7E] text-white font-medium'
                          : 'bg-[#161124] text-[#A197B0] hover:text-white'
                      }`}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
