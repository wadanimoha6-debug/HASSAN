import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  Clock,
  Eye,
  Flame,
  Image as ImageIcon,
  Lock,
  MessageCircle,
  Mic,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  FriendChatMessage,
  FriendMemberState,
  Friendship,
  InfoAccessPermission,
  PublicChatMessage,
  PublicTypingStatus,
  TraderProfile,
  TraderSharedInfo,
  TraderStory,
  UserProfile,
} from '../types/trading.ts';
import { compressImageToDataUrl } from '../lib/firebase.ts';
import {
  createStory,
  deletePublicMessage,
  deleteStory,
  getFriendPairId,
  getTraderSharedInfo,
  markFriendMessageSeen,
  markStoryViewed,
  removeFriendship,
  requestInfoAccess,
  respondFriendRequest,
  respondInfoAccess,
  sendFriendMessage,
  sendFriendRequest,
  sendPublicMessage,
  setFriendMemberState,
  setPublicTypingState,
  subscribeFriendMemberStates,
  subscribeFriendMessages,
} from '../lib/firestoreService.ts';
import { AudioNotePlayer, VoiceRecorderButton } from './VoiceRecorderButton.tsx';

interface CommunityHubViewProps {
  uid: string;
  isAdmin: boolean;
  profile: UserProfile | null;
  traderProfiles: TraderProfile[];
  publicMessages: PublicChatMessage[];
  publicTyping: PublicTypingStatus[];
  friendships: Friendship[];
  infoPermissions: InfoAccessPermission[];
  stories: TraderStory[];
  onSaveCommunityBio: (meta: { bio: string; tradingStyle: string; favoritePairs: string }) => Promise<void>;
}

type CommunityTab = 'lounge' | 'friends' | 'directory' | 'fasax';

const STORY_BACKGROUNDS = [
  { id: 'emerald', label: 'Emerald Profit', cls: 'bg-gradient-to-br from-emerald-600 via-teal-700 to-slate-900' },
  { id: 'sky', label: 'NY Session Sky', cls: 'bg-gradient-to-br from-sky-600 via-blue-700 to-slate-950' },
  { id: 'amber', label: 'Gold XAUUSD', cls: 'bg-gradient-to-br from-amber-500 via-orange-600 to-slate-900' },
  { id: 'slate', label: 'Institutional Dark', cls: 'bg-gradient-to-br from-slate-800 via-slate-900 to-black' },
];

function formatShortTime(tsMs?: number): string {
  if (!tsMs) return '';
  const d = new Date(tsMs);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getIdTimestamp(id: string): number {
  const raw = Number(id.split('_')[1]);
  return Number.isFinite(raw) ? raw : Date.now();
}

export const CommunityHubView: React.FC<CommunityHubViewProps> = ({
  uid,
  isAdmin,
  profile,
  traderProfiles,
  publicMessages,
  publicTyping,
  friendships,
  infoPermissions,
  stories,
  onSaveCommunityBio,
}) => {
  const [activeTab, setActiveTab] = useState<CommunityTab>('lounge');
  const [searchTerm, setSearchTerm] = useState('');

  // Public Chat state
  const [publicText, setPublicText] = useState('');
  const [sendingPublic, setSendingPublic] = useState(false);
  const publicTypingTimerRef = useRef<number | null>(null);
  const publicScrollRef = useRef<HTMLDivElement | null>(null);

  // Active Friend DM state
  const [selectedPairId, setSelectedPairId] = useState<string>('');
  const [friendMessages, setFriendMessages] = useState<FriendChatMessage[]>([]);
  const [friendMemberStates, setFriendMemberStates] = useState<FriendMemberState[]>([]);
  const [dmText, setDmText] = useState('');
  const [sendingDm, setSendingDm] = useState(false);
  const dmTypingTimerRef = useRef<number | null>(null);
  const dmScrollRef = useRef<HTMLDivElement | null>(null);

  // Story modals
  const [showCreateStory, setShowCreateStory] = useState(false);
  const [storyMediaType, setStoryMediaType] = useState<'TEXT' | 'IMAGE' | 'VOICE'>('TEXT');
  const [storyCaption, setStoryCaption] = useState('');
  const [storyBgStyle, setStoryBgStyle] = useState('emerald');
  const [storyPairTag, setStoryPairTag] = useState('XAUUSD');
  const [storyImageDataUrl, setStoryImageDataUrl] = useState('');
  const [savingStory, setSavingStory] = useState(false);
  const [activeStory, setActiveStory] = useState<TraderStory | null>(null);

  // Profile Modal + Friend Fasax Info
  const [viewingProfileUid, setViewingProfileUid] = useState<string | null>(null);
  const [sharedInfo, setSharedInfo] = useState<TraderSharedInfo | null>(null);
  const [loadingSharedInfo, setLoadingSharedInfo] = useState(false);

  // Own Community Card edit state
  const myProfileCard = useMemo(
    () => traderProfiles.find((p) => p.uid === uid) || null,
    [traderProfiles, uid]
  );
  const [editingBio, setEditingBio] = useState(false);
  const [bioInput, setBioInput] = useState('');
  const [styleInput, setStyleInput] = useState('');
  const [pairsInput, setPairsInput] = useState('');
  const [savingBio, setSavingBio] = useState(false);

  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const myName = profile?.fullName || 'Trader';
  const myUsername = profile?.username || 'trader';
  const myPhoto = profile?.photoDataUrl;

  useEffect(() => {
    if (myProfileCard && !editingBio) {
      setBioInput(myProfileCard.bio || '');
      setStyleInput(myProfileCard.tradingStyle || 'ICT / Price Action');
      setPairsInput(myProfileCard.favoritePairs || 'XAUUSD, EURUSD, GBPUSD');
    }
  }, [myProfileCard, editingBio]);

  const acceptedFriendships = useMemo(
    () => friendships.filter((f) => f.status === 'ACCEPTED'),
    [friendships]
  );
  const incomingRequests = useMemo(
    () => friendships.filter((f) => f.status === 'PENDING' && f.recipientId === uid),
    [friendships, uid]
  );
  const outgoingRequests = useMemo(
    () => friendships.filter((f) => f.status === 'PENDING' && f.requesterId === uid),
    [friendships, uid]
  );

  const incomingInfoRequests = useMemo(
    () => infoPermissions.filter((p) => p.ownerUid === uid && p.status === 'PENDING'),
    [infoPermissions, uid]
  );

  const activeFriendship = useMemo(
    () => acceptedFriendships.find((f) => f.id === selectedPairId) || acceptedFriendships[0] || null,
    [acceptedFriendships, selectedPairId]
  );

  useEffect(() => {
    if (!selectedPairId && acceptedFriendships.length > 0) {
      setSelectedPairId(acceptedFriendships[0].id);
    }
  }, [acceptedFriendships, selectedPairId]);

  // Subscribe to Active Friend DM messages & typing/seen states
  useEffect(() => {
    if (!activeFriendship) {
      setFriendMessages([]);
      setFriendMemberStates([]);
      return;
    }
    const unsubMsgs = subscribeFriendMessages(activeFriendship.id, uid, setFriendMessages);
    const unsubStates = subscribeFriendMemberStates(activeFriendship.id, uid, setFriendMemberStates);

    setFriendMemberState({
      pairId: activeFriendship.id,
      uid,
      participantIds: activeFriendship.users,
      isTyping: false,
      lastSeenAtMs: Date.now(),
    });

    return () => {
      unsubMsgs();
      unsubStates();
    };
  }, [activeFriendship?.id, uid]);

  // Mark incoming friend messages as Seen ✓✓ when viewing that friend's chat
  useEffect(() => {
    if (activeTab !== 'friends' || !activeFriendship) return;
    const unread = friendMessages.filter((m) => m.recipientId === uid && !m.readByRecipient);
    if (unread.length === 0) return;
    unread.forEach((m) => {
      markFriendMessageSeen(activeFriendship.id, m.id);
    });
    setFriendMemberState({
      pairId: activeFriendship.id,
      uid,
      participantIds: activeFriendship.users,
      isTyping: false,
      lastSeenAtMs: Date.now(),
    });
  }, [activeTab, activeFriendship?.id, friendMessages, uid]);

  // Auto-scroll Public Lounge
  useEffect(() => {
    if (activeTab === 'lounge' && publicScrollRef.current) {
      publicScrollRef.current.scrollTop = publicScrollRef.current.scrollHeight;
    }
  }, [publicMessages.length, activeTab]);

  // Auto-scroll Friend DM
  useEffect(() => {
    if (activeTab === 'friends' && dmScrollRef.current) {
      dmScrollRef.current.scrollTop = dmScrollRef.current.scrollHeight;
    }
  }, [friendMessages.length, activeTab, activeFriendship?.id]);

  // Live typing indicator list for Public Lounge (other users within last 5s)
  const activePublicTypers = useMemo(() => {
    const cutoff = Date.now() - 5500;
    return publicTyping.filter((t) => t.uid !== uid && t.isTyping && t.updatedAtMs > cutoff);
  }, [publicTyping, uid]);

  // Partner info for active friend DM
  const activeFriendPartner = useMemo(() => {
    if (!activeFriendship) return null;
    const partnerUid = activeFriendship.users.find((u) => u !== uid) || '';
    const card = traderProfiles.find((p) => p.uid === partnerUid);
    const isRequester = activeFriendship.requesterId === partnerUid;
    return {
      uid: partnerUid,
      name: card?.fullName || (isRequester ? activeFriendship.requesterName : activeFriendship.recipientName),
      username: card?.username || (isRequester ? activeFriendship.requesterUsername : activeFriendship.recipientUsername),
      photo: card?.photoDataUrl || (isRequester ? activeFriendship.requesterPhoto : activeFriendship.recipientPhoto),
    };
  }, [activeFriendship, traderProfiles, uid]);

  const partnerMemberState = useMemo(() => {
    if (!activeFriendPartner) return null;
    return friendMemberStates.find((s) => s.uid === activeFriendPartner.uid) || null;
  }, [friendMemberStates, activeFriendPartner]);

  const isPartnerTyping = Boolean(
    partnerMemberState?.isTyping && Date.now() - partnerMemberState.typingUpdatedAtMs < 5500
  );

  // Load friend-gated TraderSharedInfo whenever viewingProfileUid changes & permission is APPROVED (or own)
  const viewedProfile = useMemo(
    () => (viewingProfileUid ? traderProfiles.find((p) => p.uid === viewingProfileUid) || null : null),
    [traderProfiles, viewingProfileUid]
  );

  const viewedFriendship = useMemo(() => {
    if (!viewingProfileUid || viewingProfileUid === uid) return null;
    const pairId = getFriendPairId(uid, viewingProfileUid);
    return friendships.find((f) => f.id === pairId) || null;
  }, [friendships, uid, viewingProfileUid]);

  const viewedPermission = useMemo(() => {
    if (!viewingProfileUid || viewingProfileUid === uid) return null;
    return infoPermissions.find((p) => p.ownerUid === viewingProfileUid && p.viewerUid === uid) || null;
  }, [infoPermissions, uid, viewingProfileUid]);

  useEffect(() => {
    if (!viewingProfileUid) {
      setSharedInfo(null);
      return;
    }
    const isOwn = viewingProfileUid === uid;
    const hasFasax = viewedPermission?.status === 'APPROVED';
    if (!isOwn && !hasFasax) {
      setSharedInfo(null);
      return;
    }
    let cancelled = false;
    setLoadingSharedInfo(true);
    getTraderSharedInfo(viewingProfileUid)
      .then((data) => {
        if (!cancelled) setSharedInfo(data);
      })
      .finally(() => {
        if (!cancelled) setLoadingSharedInfo(false);
      });
    return () => {
      cancelled = true;
    };
  }, [viewingProfileUid, uid, viewedPermission?.status]);

  // Handlers: Public Chat
  const handlePublicTextChange = (val: string) => {
    setPublicText(val);
    setPublicTypingState(uid, myName, myUsername, val.trim().length > 0);
    if (publicTypingTimerRef.current !== null) window.clearTimeout(publicTypingTimerRef.current);
    if (val.trim().length > 0) {
      publicTypingTimerRef.current = window.setTimeout(() => {
        setPublicTypingState(uid, myName, myUsername, false);
      }, 2800);
    }
  };

  const handleSendPublicText = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = publicText.trim();
    if (!cleaned || sendingPublic) return;
    setSendingPublic(true);
    try {
      await sendPublicMessage({
        userId: uid,
        userName: myName,
        username: myUsername,
        photoDataUrl: myPhoto,
        msgType: 'TEXT',
        text: cleaned,
      });
      setPublicText('');
      setPublicTypingState(uid, myName, myUsername, false);
    } finally {
      setSendingPublic(false);
    }
  };

  const handleSendPublicVoice = async (audioDataUrl: string, durationSec: number) => {
    await sendPublicMessage({
      userId: uid,
      userName: myName,
      username: myUsername,
      photoDataUrl: myPhoto,
      msgType: 'VOICE',
      audioDataUrl,
      audioDurationSec: durationSec,
    });
  };

  // Handlers: Friend DM
  const handleDmTextChange = (val: string) => {
    setDmText(val);
    if (!activeFriendship) return;
    setFriendMemberState({
      pairId: activeFriendship.id,
      uid,
      participantIds: activeFriendship.users,
      isTyping: val.trim().length > 0,
      lastSeenAtMs: Date.now(),
    });
    if (dmTypingTimerRef.current !== null) window.clearTimeout(dmTypingTimerRef.current);
    if (val.trim().length > 0) {
      dmTypingTimerRef.current = window.setTimeout(() => {
        setFriendMemberState({
          pairId: activeFriendship.id,
          uid,
          participantIds: activeFriendship.users,
          isTyping: false,
        });
      }, 2800);
    }
  };

  const handleSendDmText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFriendship) return;
    const cleaned = dmText.trim();
    if (!cleaned || sendingDm) return;
    setSendingDm(true);
    try {
      await sendFriendMessage({
        friendship: activeFriendship,
        senderId: uid,
        senderName: myName,
        msgType: 'TEXT',
        text: cleaned,
      });
      setDmText('');
      setFriendMemberState({
        pairId: activeFriendship.id,
        uid,
        participantIds: activeFriendship.users,
        isTyping: false,
        lastSeenAtMs: Date.now(),
      });
    } finally {
      setSendingDm(false);
    }
  };

  const handleSendDmVoice = async (audioDataUrl: string, durationSec: number) => {
    if (!activeFriendship) return;
    await sendFriendMessage({
      friendship: activeFriendship,
      senderId: uid,
      senderName: myName,
      msgType: 'VOICE',
      audioDataUrl,
      audioDurationSec: durationSec,
    });
  };

  // Handlers: Stories
  const handleStoryImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToDataUrl(file, 960, 110000);
    setStoryImageDataUrl(compressed);
  };

  const handlePublishStory = async (voiceAudioUrl?: string, voiceDuration?: number) => {
    if (savingStory) return;
    if (storyMediaType === 'TEXT' && !storyCaption.trim()) {
      setActionNotice('Write a story update or market bias first.');
      return;
    }
    if (storyMediaType === 'IMAGE' && !storyImageDataUrl) {
      setActionNotice('Select a chart or screenshot image first.');
      return;
    }
    setSavingStory(true);
    try {
      await createStory({
        userId: uid,
        userName: myName,
        username: myUsername,
        userPhoto: myPhoto,
        mediaType: voiceAudioUrl ? 'VOICE' : storyMediaType,
        caption: storyCaption.trim() || undefined,
        bgStyle: storyBgStyle,
        imageDataUrl: storyMediaType === 'IMAGE' ? storyImageDataUrl : undefined,
        audioDataUrl: voiceAudioUrl,
        audioDurationSec: voiceDuration,
        pairTag: storyPairTag.trim().toUpperCase() || undefined,
      });
      setShowCreateStory(false);
      setStoryCaption('');
      setStoryImageDataUrl('');
      setActionNotice('24-hour story published to the Trader Community!');
    } finally {
      setSavingStory(false);
    }
  };

  const handleOpenStory = (story: TraderStory) => {
    setActiveStory(story);
    if (story.userId !== uid) {
      markStoryViewed(story, uid);
    }
  };

  // Filtered directory
  const filteredTraders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return traderProfiles.filter((p) => {
      if (!q) return true;
      return (
        p.fullName.toLowerCase().includes(q) ||
        p.username.toLowerCase().includes(q) ||
        (p.tradingStyle || '').toLowerCase().includes(q) ||
        (p.favoritePairs || '').toLowerCase().includes(q)
      );
    });
  }, [traderProfiles, searchTerm]);

  const cardClass =
    'bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.08] rounded-xl';

  return (
    <div className="space-y-5">
      {/* Header + 24h Stories Strip */}
      <div className={`${cardClass} p-4 sm:p-5 space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-sky-500" />
              <span>Trader Community, Stories & Friend Streaks</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Public chat with voice notes, friend requests, private DMs with daily streaks, 24h stories, and Fasax-protected profiles.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'lounge', label: 'Public Chat' },
                {
                  id: 'friends',
                  label: `Friends & DMs${incomingRequests.length > 0 ? ` (${incomingRequests.length})` : ''}`,
                },
                { id: 'directory', label: `Traders (${traderProfiles.length})` },
                {
                  id: 'fasax',
                  label: `Fasax Access${incomingInfoRequests.length > 0 ? ` (${incomingInfoRequests.length})` : ''}`,
                },
              ] as { id: CommunityTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  activeTab === t.id
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950'
                    : 'bg-slate-100 dark:bg-[#090B0E] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {actionNotice && (
          <div className="px-3 py-2 rounded-lg bg-sky-500/10 border border-sky-500/30 text-xs text-sky-700 dark:text-sky-300 flex items-center justify-between">
            <span>{actionNotice}</span>
            <button type="button" onClick={() => setActionNotice(null)} className="text-xs font-semibold hover:underline">
              Dismiss
            </button>
          </div>
        )}

        {/* 24-Hour Stories Row */}
        <div className="flex items-center gap-3 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setShowCreateStory(true)}
            className="shrink-0 w-20 flex flex-col items-center gap-1.5 group"
          >
            <div className="w-14 h-14 rounded-full border-2 border-dashed border-sky-500 bg-sky-500/10 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Plus className="w-6 h-6 text-sky-500" />
            </div>
            <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300 truncate w-full text-center">
              Add Story
            </span>
          </button>

          {stories.map((story) => {
            const seen = story.viewerIds.includes(uid) || story.userId === uid;
            return (
              <button
                key={story.id}
                type="button"
                onClick={() => handleOpenStory(story)}
                className="shrink-0 w-20 flex flex-col items-center gap-1.5 group"
              >
                <div
                  className={`p-0.5 rounded-full ${
                    seen
                      ? 'bg-slate-300 dark:bg-white/20'
                      : 'bg-gradient-to-tr from-amber-500 via-rose-500 to-sky-500'
                  } group-hover:scale-105 transition-transform`}
                >
                  <div className="w-13 h-13 w-[52px] h-[52px] rounded-full bg-white dark:bg-[#090B0E] p-0.5 overflow-hidden flex items-center justify-center">
                    {story.userPhoto ? (
                      <img src={story.userPhoto} alt={story.userName} className="w-full h-full rounded-full object-cover" />
                    ) : (
                      <span className="text-xs font-bold text-slate-800 dark:text-white">
                        {story.userName.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>
                </div>
                <span className="text-[11px] text-slate-700 dark:text-slate-300 truncate w-full text-center">
                  {story.userId === uid ? 'Your Story' : story.userName.split(' ')[0]}
                </span>
              </button>
            );
          })}

          {stories.length === 0 && (
            <div className="text-xs text-slate-400 dark:text-slate-500 px-2">
              No active 24h stories yet — share a setup, chart, or voice note!
            </div>
          )}
        </div>
      </div>

      {/* TAB 1: PUBLIC COMMUNITY CHAT (TEXT + VOICE NOTES + TYPING) */}
      {activeTab === 'lounge' && (
        <div className={`${cardClass} flex flex-col h-[560px]`}>
          <div className="px-4 py-3 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between">
            <div>
              <h3 className="text-sm font-display font-bold text-slate-900 dark:text-white">
                Global Traders Public Chat
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Click any trader’s name or photo to view their profile, add them as a friend, or share setups.
              </p>
            </div>
            <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
              {traderProfiles.length} Traders
            </span>
          </div>

          <div ref={publicScrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
            {publicMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-400">
                <MessageCircle className="w-8 h-8 mb-2 opacity-40" />
                <p>No messages in Public Chat yet. Say hello or drop a voice note!</p>
              </div>
            ) : (
              publicMessages.map((msg) => {
                const isMine = msg.userId === uid;
                return (
                  <div key={msg.id} className={`flex gap-2.5 ${isMine ? 'justify-end' : 'justify-start'}`}>
                    {!isMine && (
                      <button
                        type="button"
                        onClick={() => setViewingProfileUid(msg.userId)}
                        className="shrink-0 w-8 h-8 rounded-full overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#171B23] flex items-center justify-center text-[11px] font-bold"
                        title={`View ${msg.userName}'s profile`}
                      >
                        {msg.photoDataUrl ? (
                          <img src={msg.photoDataUrl} alt={msg.userName} className="w-full h-full object-cover" />
                        ) : (
                          msg.userName.slice(0, 2).toUpperCase()
                        )}
                      </button>
                    )}

                    <div
                      className={`max-w-[82%] sm:max-w-[70%] rounded-xl px-3.5 py-2.5 text-xs space-y-1 ${
                        isMine
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950'
                          : 'bg-slate-100 dark:bg-[#171B23] text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setViewingProfileUid(msg.userId)}
                          className="font-semibold text-[11px] hover:underline text-left"
                        >
                          {msg.userName} <span className="opacity-65 font-mono">@{msg.username}</span>
                        </button>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] opacity-60 font-mono">
                            {formatShortTime(getIdTimestamp(msg.id))}
                          </span>
                          {(isMine || isAdmin) && (
                            <button
                              type="button"
                              onClick={() => deletePublicMessage(msg.id)}
                              title="Delete message"
                              className="opacity-60 hover:opacity-100 text-red-400"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      {msg.msgType === 'VOICE' && msg.audioDataUrl ? (
                        <AudioNotePlayer
                          src={msg.audioDataUrl}
                          durationSec={msg.audioDurationSec}
                          isOwn={isMine}
                        />
                      ) : (
                        <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {activePublicTypers.length > 0 && (
            <div className="px-4 py-1 text-[11px] font-mono text-sky-600 dark:text-sky-400 bg-slate-50 dark:bg-[#0C0F14] border-t border-slate-200 dark:border-white/[0.06]">
              {activePublicTypers.map((t) => t.fullName.split(' ')[0]).join(', ')} is typing...
            </div>
          )}

          <form
            onSubmit={handleSendPublicText}
            className="p-3 border-t border-slate-200 dark:border-white/[0.08] flex flex-wrap sm:flex-nowrap items-center gap-2"
          >
            <VoiceRecorderButton onSendVoice={handleSendPublicVoice} />
            <input
              type="text"
              value={publicText}
              onChange={(e) => handlePublicTextChange(e.target.value)}
              placeholder="Write a message to all traders..."
              className="flex-1 min-w-[160px] px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={!publicText.trim() || sendingPublic}
              className="px-4 py-2 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold text-xs rounded-lg disabled:opacity-50 flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: FRIENDS, STREAKS & PRIVATE 1-ON-1 CHAT */}
      {activeTab === 'friends' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Left Panel: Requests + Accepted Friends */}
          <div className={`${cardClass} p-4 space-y-4 lg:col-span-1`}>
            {incomingRequests.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                  Friend Requests ({incomingRequests.length})
                </p>
                {incomingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => setViewingProfileUid(req.requesterId)}
                      className="min-w-0 text-left"
                    >
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {req.requesterName}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                        @{req.requesterUsername}
                      </p>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          respondFriendRequest({
                            pairId: req.id,
                            status: 'ACCEPTED',
                            recipientName: myName,
                            recipientUsername: myUsername,
                            recipientPhoto: myPhoto,
                          })
                        }
                        className="px-2 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          respondFriendRequest({
                            pairId: req.id,
                            status: 'DECLINED',
                            recipientName: myName,
                            recipientUsername: myUsername,
                            recipientPhoto: myPhoto,
                          })
                        }
                        className="px-2 py-1 rounded bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-[11px]"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Accepted Friends ({acceptedFriendships.length})
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('directory')}
                  className="text-[11px] text-sky-600 dark:text-sky-400 hover:underline font-medium"
                >
                  + Find Traders
                </button>
              </div>

              {acceptedFriendships.length === 0 ? (
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#090B0E] text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                  <p>No accepted friends yet.</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('directory')}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold"
                  >
                    Browse Traders & Send Request
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-[380px] overflow-y-auto">
                  {acceptedFriendships.map((fr) => {
                    const partnerUid = fr.users.find((u) => u !== uid) || '';
                    const card = traderProfiles.find((p) => p.uid === partnerUid);
                    const isReq = fr.requesterId === partnerUid;
                    const pName = card?.fullName || (isReq ? fr.requesterName : fr.recipientName);
                    const pUser = card?.username || (isReq ? fr.requesterUsername : fr.recipientUsername);
                    const pPhoto = card?.photoDataUrl || (isReq ? fr.requesterPhoto : fr.recipientPhoto);
                    const isSelected = activeFriendship?.id === fr.id;

                    return (
                      <button
                        key={fr.id}
                        type="button"
                        onClick={() => setSelectedPairId(fr.id)}
                        className={`w-full p-2.5 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors ${
                          isSelected
                            ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 border-slate-900 dark:border-slate-100'
                            : 'bg-slate-50 dark:bg-[#090B0E] border-slate-200 dark:border-white/10 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-white/5'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {pPhoto ? (
                            <img src={pPhoto} alt={pName} className="w-8 h-8 rounded-full object-cover shrink-0" />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-sky-500/20 text-sky-500 flex items-center justify-center text-xs font-bold shrink-0">
                              {pName.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{pName}</p>
                            <p className="text-[10px] font-mono opacity-70 truncate">@{pUser}</p>
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold flex items-center gap-1 shrink-0 ${
                            fr.streakCount > 0
                              ? 'bg-amber-500/20 text-amber-500'
                              : 'opacity-60'
                          }`}
                          title="Mutual Daily Chat Streak"
                        >
                          <Flame className="w-3 h-3" />
                          {fr.streakCount || 0}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {outgoingRequests.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-white/[0.06]">
                <p className="text-[11px] font-semibold text-slate-500">Sent Pending ({outgoingRequests.length})</p>
                {outgoingRequests.map((req) => (
                  <div key={req.id} className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span className="truncate">{req.recipientName} (@{req.recipientUsername})</span>
                    <button
                      type="button"
                      onClick={() => removeFriendship(req.id)}
                      className="text-[11px] text-red-500 hover:underline shrink-0"
                    >
                      Cancel
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Panel: Private Friend Chat with Voice, Streaks, Typing & Seen */}
          <div className={`${cardClass} lg:col-span-2 flex flex-col h-[540px]`}>
            {!activeFriendship || !activeFriendPartner ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center text-xs text-slate-400 space-y-2">
                <MessageCircle className="w-9 h-9 opacity-40" />
                <p>Select an accepted friend on the left to start private text & voice chat.</p>
              </div>
            ) : (
              <>
                <div className="px-4 py-3 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setViewingProfileUid(activeFriendPartner.uid)}
                    className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-85"
                  >
                    {activeFriendPartner.photo ? (
                      <img
                        src={activeFriendPartner.photo}
                        alt={activeFriendPartner.name}
                        className="w-9 h-9 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-sky-500/15 text-sky-500 flex items-center justify-center text-xs font-bold shrink-0">
                        {activeFriendPartner.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {activeFriendPartner.name}{' '}
                        <span className="font-mono font-normal text-slate-500">@{activeFriendPartner.username}</span>
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {isPartnerTyping ? (
                          <span className="text-emerald-500 font-semibold">typing...</span>
                        ) : partnerMemberState?.lastSeenAtMs ? (
                          `Last seen ${formatShortTime(partnerMemberState.lastSeenAtMs)}`
                        ) : (
                          'Click profile for Fasax / trading stats'
                        )}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <div
                      className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-mono font-bold flex items-center gap-1"
                      title="Chat together on consecutive days to grow your streak!"
                    >
                      <Flame className="w-3.5 h-3.5" />
                      <span>{activeFriendship.streakCount || 0}d Streak</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setViewingProfileUid(activeFriendPartner.uid)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5"
                    >
                      Profile / Fasax
                    </button>
                  </div>
                </div>

                <div ref={dmScrollRef} className="flex-1 overflow-y-auto p-4 space-y-2.5">
                  {friendMessages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-xs text-slate-400 text-center">
                      <p>Start a conversation with {activeFriendPartner.name} to build your 🔥 streak!</p>
                    </div>
                  ) : (
                    friendMessages.map((m) => {
                      const isMine = m.senderId === uid;
                      return (
                        <div key={m.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[82%] sm:max-w-[70%] rounded-xl px-3.5 py-2.5 text-xs space-y-1 ${
                              isMine
                                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950'
                                : 'bg-slate-100 dark:bg-[#171B23] text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {m.msgType === 'VOICE' && m.audioDataUrl ? (
                              <AudioNotePlayer
                                src={m.audioDataUrl}
                                durationSec={m.audioDurationSec}
                                isOwn={isMine}
                              />
                            ) : (
                              <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
                            )}
                            <div className="flex items-center justify-end gap-1.5 text-[10px] opacity-70 font-mono">
                              <span>{formatShortTime(getIdTimestamp(m.id))}</span>
                              {isMine &&
                                (m.readByRecipient ? (
                                  <span className="inline-flex items-center gap-0.5 text-sky-400 dark:text-sky-600 font-semibold">
                                    <CheckCheck className="w-3.5 h-3.5" />
                                    Seen
                                  </span>
                                ) : (
                                  <Check className="w-3 h-3" />
                                ))}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {isPartnerTyping && (
                  <div className="px-4 py-1 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 bg-slate-50 dark:bg-[#0C0F14] border-t border-slate-200 dark:border-white/[0.06]">
                    {activeFriendPartner.name.split(' ')[0]} is typing...
                  </div>
                )}

                <form
                  onSubmit={handleSendDmText}
                  className="p-3 border-t border-slate-200 dark:border-white/[0.08] flex flex-wrap sm:flex-nowrap items-center gap-2"
                >
                  <VoiceRecorderButton onSendVoice={handleSendDmVoice} />
                  <input
                    type="text"
                    value={dmText}
                    onChange={(e) => handleDmTextChange(e.target.value)}
                    placeholder={`Message ${activeFriendPartner.name.split(' ')[0]}...`}
                    className="flex-1 min-w-[160px] px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={!dmText.trim() || sendingDm}
                    className="px-4 py-2 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold text-xs rounded-lg disabled:opacity-50 flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: TRADERS DIRECTORY & OWN BIO */}
      {activeTab === 'directory' && (
        <div className="space-y-4">
          {/* Edit Own Public Trader Card */}
          <div className={`${cardClass} p-4 space-y-3`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-display font-bold text-slate-900 dark:text-white">
                  Your Public Trader Card (@{myUsername})
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Only your name, photo, bio, and style are public. Private P&L and stats require your Fasax approval.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingBio(!editingBio)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-200 self-start"
              >
                {editingBio ? 'Cancel' : 'Edit Community Bio'}
              </button>
            </div>

            {editingBio && (
              <div className="grid sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200 dark:border-white/[0.06]">
                <input
                  type="text"
                  value={styleInput}
                  onChange={(e) => setStyleInput(e.target.value)}
                  placeholder="Trading style (e.g. ICT / Scalping)"
                  className="px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={pairsInput}
                  onChange={(e) => setPairsInput(e.target.value)}
                  placeholder="Favorite pairs (e.g. XAUUSD, EURUSD)"
                  className="px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={bioInput}
                    onChange={(e) => setBioInput(e.target.value)}
                    placeholder="Short trader bio..."
                    className="flex-1 px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={savingBio}
                    onClick={async () => {
                      setSavingBio(true);
                      try {
                        await onSaveCommunityBio({
                          bio: bioInput.trim(),
                          tradingStyle: styleInput.trim(),
                          favoritePairs: pairsInput.trim(),
                        });
                        setEditingBio(false);
                        setActionNotice('Community profile card updated.');
                      } finally {
                        setSavingBio(false);
                      }
                    }}
                    className="px-3 py-2 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold text-xs rounded-lg"
                  >
                    {savingBio ? '...' : 'Save'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Search & Trader Grid */}
          <div className={`${cardClass} p-4 space-y-4`}>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search traders by name, @username, strategy style, or pairs..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredTraders.map((trader) => {
                const isMe = trader.uid === uid;
                const pairId = getFriendPairId(uid, trader.uid);
                const fr = friendships.find((f) => f.id === pairId);

                return (
                  <div
                    key={trader.uid}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/[0.08] flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      {trader.photoDataUrl ? (
                        <img
                          src={trader.photoDataUrl}
                          alt={trader.fullName}
                          className="w-10 h-10 rounded-full object-cover shrink-0 border border-slate-200 dark:border-white/10"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-[#171B23] flex items-center justify-center text-xs font-bold shrink-0">
                          {trader.fullName.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {trader.fullName} {isMe && <span className="text-sky-500">(You)</span>}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                          @{trader.username}
                        </p>
                        {trader.tradingStyle && (
                          <p className="text-[11px] text-sky-600 dark:text-sky-400 mt-0.5 truncate">
                            {trader.tradingStyle}
                          </p>
                        )}
                      </div>
                    </div>

                    {trader.bio && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">{trader.bio}</p>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setViewingProfileUid(trader.uid)}
                        className="flex-1 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/5"
                      >
                        View Profile
                      </button>

                      {!isMe && !fr && (
                        <button
                          type="button"
                          onClick={async () => {
                            await sendFriendRequest({
                              requesterId: uid,
                              requesterName: myName,
                              requesterUsername: myUsername,
                              requesterPhoto: myPhoto,
                              recipientId: trader.uid,
                              recipientName: trader.fullName,
                              recipientUsername: trader.username,
                              recipientPhoto: trader.photoDataUrl,
                            });
                            setActionNotice(`Friend request sent to ${trader.fullName}.`);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold flex items-center gap-1"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </button>
                      )}

                      {!isMe && fr?.status === 'PENDING' && (
                        <span className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[11px] font-mono">
                          Pending
                        </span>
                      )}

                      {!isMe && fr?.status === 'ACCEPTED' && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPairId(fr.id);
                            setActiveTab('friends');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Chat</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: FASAX / INFO ACCESS PERMISSIONS */}
      {activeTab === 'fasax' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={`${cardClass} p-4 space-y-3`}>
            <h3 className="text-sm font-display font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>Friends Requesting Your Trading Info (Fasax)</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Approve or deny which friends are allowed to inspect your Net P&L, Win Rate, and Pips performance.
            </p>
            <div className="space-y-2">
              {infoPermissions.filter((p) => p.ownerUid === uid).length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">No info access requests yet.</p>
              ) : (
                infoPermissions
                  .filter((p) => p.ownerUid === uid)
                  .map((perm) => (
                    <div
                      key={perm.id}
                      className="p-3 rounded-lg bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {perm.viewerName} <span className="font-mono opacity-60">@{perm.viewerUsername}</span>
                        </p>
                        <p className="text-[11px] font-mono text-slate-500">Status: {perm.status}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {perm.status !== 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() => respondInfoAccess(perm.id, 'APPROVED', myName, myUsername)}
                            className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                          >
                            Fasax Sii (Approve)
                          </button>
                        )}
                        {perm.status !== 'DENIED' && (
                          <button
                            type="button"
                            onClick={() => respondInfoAccess(perm.id, 'DENIED', myName, myUsername)}
                            className="px-2.5 py-1 rounded bg-red-600/90 text-white text-[11px] font-semibold"
                          >
                            {perm.status === 'APPROVED' ? 'Revoke' : 'Deny'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>

          <div className={`${cardClass} p-4 space-y-3`}>
            <h3 className="text-sm font-display font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-sky-500" />
              <span>Your Outgoing Fasax Requests</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Once a friend approves your request, click View Stats to open their live trading performance.
            </p>
            <div className="space-y-2">
              {infoPermissions.filter((p) => p.viewerUid === uid).length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  Open any accepted friend’s profile and click “Request Info Access” to request Fasax.
                </p>
              ) : (
                infoPermissions
                  .filter((p) => p.viewerUid === uid)
                  .map((perm) => (
                    <div
                      key={perm.id}
                      className="p-3 rounded-lg bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {perm.ownerName || 'Friend'}{' '}
                          {perm.ownerUsername && <span className="font-mono opacity-60">@{perm.ownerUsername}</span>}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500">Status: {perm.status}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setViewingProfileUid(perm.ownerUid)}
                        className="px-2.5 py-1 rounded bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 text-[11px] font-semibold shrink-0"
                      >
                        {perm.status === 'APPROVED' ? 'View Stats' : 'Open Profile'}
                      </button>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE 24-HOUR STORY */}
      {showCreateStory && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/15 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display font-bold text-slate-900 dark:text-white">
                Post 24-Hour Trader Story
              </h3>
              <button type="button" onClick={() => setShowCreateStory(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'TEXT', label: 'Text Card', icon: MessageCircle },
                  { id: 'IMAGE', label: 'Chart Image', icon: ImageIcon },
                  { id: 'VOICE', label: 'Voice Story', icon: Mic },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setStoryMediaType(m.id)}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1.5 ${
                    storyMediaType === m.id
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 border-slate-900 dark:border-slate-100'
                      : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <m.icon className="w-3.5 h-3.5" />
                  <span>{m.label}</span>
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <label className="block text-[11px] text-slate-500">Pair Tag (Optional)</label>
              <input
                type="text"
                value={storyPairTag}
                onChange={(e) => setStoryPairTag(e.target.value.toUpperCase())}
                placeholder="e.g. XAUUSD, EURUSD"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs font-mono text-slate-900 dark:text-white"
              />
            </div>

            {storyMediaType === 'TEXT' && (
              <div className="space-y-2">
                <label className="block text-[11px] text-slate-500">Card Theme</label>
                <div className="flex gap-2">
                  {STORY_BACKGROUNDS.map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => setStoryBgStyle(bg.id)}
                      className={`flex-1 h-7 rounded-lg ${bg.cls} ${
                        storyBgStyle === bg.id ? 'ring-2 ring-sky-400' : 'opacity-70'
                      }`}
                      title={bg.label}
                    />
                  ))}
                </div>
              </div>
            )}

            {storyMediaType === 'IMAGE' && (
              <div className="space-y-2">
                <label className="block text-[11px] text-slate-500">Upload Chart Screenshot</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleStoryImageChange}
                  className="text-xs text-slate-600 dark:text-slate-300"
                />
                {storyImageDataUrl && (
                  <img src={storyImageDataUrl} alt="Story preview" className="max-h-40 rounded-lg object-cover border border-white/10" />
                )}
              </div>
            )}

            <textarea
              rows={3}
              value={storyCaption}
              onChange={(e) => setStoryCaption(e.target.value)}
              placeholder="Share your market outlook, daily trade bias, or reflection..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/10 rounded-lg text-xs text-slate-900 dark:text-white"
            />

            {storyMediaType === 'VOICE' ? (
              <div className="flex items-center justify-between pt-2">
                <span className="text-[11px] text-slate-500">Record & publish voice story:</span>
                <VoiceRecorderButton
                  compactLabel="Record Voice Story"
                  onSendVoice={(audioDataUrl, dur) => handlePublishStory(audioDataUrl, dur)}
                />
              </div>
            ) : (
              <button
                type="button"
                disabled={savingStory}
                onClick={() => handlePublishStory()}
                className="w-full py-2.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold text-xs rounded-lg disabled:opacity-50"
              >
                {savingStory ? 'Publishing...' : 'Publish 24h Story'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* MODAL: STORY VIEWER */}
      {activeStory && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl overflow-hidden border border-white/15 bg-[#0C0F14] text-white shadow-2xl">
            <div className="p-4 flex items-center justify-between border-b border-white/10">
              <button
                type="button"
                onClick={() => {
                  const target = activeStory.userId;
                  setActiveStory(null);
                  setViewingProfileUid(target);
                }}
                className="flex items-center gap-2.5 text-left"
              >
                {activeStory.userPhoto ? (
                  <img src={activeStory.userPhoto} alt={activeStory.userName} className="w-8 h-8 rounded-full object-cover" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-sky-500/20 text-sky-400 flex items-center justify-center text-xs font-bold">
                    {activeStory.userName.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <p className="text-xs font-bold">{activeStory.userName}</p>
                  <p className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {formatShortTime(activeStory.createdAtMs)}
                    {activeStory.pairTag && <span>· {activeStory.pairTag}</span>}
                  </p>
                </div>
              </button>
              <div className="flex items-center gap-2">
                {(activeStory.userId === uid || isAdmin) && (
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteStory(activeStory.id);
                      setActiveStory(null);
                    }}
                    className="p-1.5 text-red-400 hover:bg-red-500/10 rounded-lg"
                    title="Delete story"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveStory(null)}
                  className="p-1.5 text-slate-300 hover:text-white rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div
              className={`min-h-[300px] p-6 flex flex-col items-center justify-center text-center gap-4 ${
                activeStory.mediaType === 'TEXT'
                  ? STORY_BACKGROUNDS.find((b) => b.id === activeStory.bgStyle)?.cls || STORY_BACKGROUNDS[0].cls
                  : 'bg-[#090B0E]'
              }`}
            >
              {activeStory.imageDataUrl && (
                <img
                  src={activeStory.imageDataUrl}
                  alt="Story chart"
                  className="max-h-72 w-full object-contain rounded-lg"
                />
              )}
              {activeStory.audioDataUrl && (
                <div className="p-4 rounded-xl bg-white/10 border border-white/15">
                  <AudioNotePlayer src={activeStory.audioDataUrl} durationSec={activeStory.audioDurationSec} isOwn />
                </div>
              )}
              {activeStory.caption && (
                <p className="text-sm font-medium leading-relaxed whitespace-pre-wrap">{activeStory.caption}</p>
              )}
            </div>

            <div className="px-4 py-2.5 bg-black/50 text-[11px] font-mono text-slate-400 flex items-center justify-between">
              <span className="flex items-center gap-1">
                <Eye className="w-3.5 h-3.5" />
                {activeStory.viewerIds.length} views
              </span>
              <span>Expires in 24h</span>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: TRADER PROFILE & FASAX INFO GATE */}
      {viewingProfileUid && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/15 rounded-xl p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                {viewedProfile?.photoDataUrl ? (
                  <img
                    src={viewedProfile.photoDataUrl}
                    alt={viewedProfile.fullName}
                    className="w-12 h-12 rounded-full object-cover border border-slate-200 dark:border-white/15"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-sky-500/15 text-sky-500 flex items-center justify-center text-sm font-bold">
                    {(viewedProfile?.fullName || 'TR').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">
                    {viewedProfile?.fullName || 'Trader Profile'}
                  </h3>
                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    @{viewedProfile?.username || 'trader'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingProfileUid(null)}
                className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {viewedProfile && (
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#090B0E] border border-slate-200 dark:border-white/[0.06] space-y-1.5 text-xs">
                {viewedProfile.tradingStyle && (
                  <p className="text-slate-700 dark:text-slate-300">
                    <span className="font-semibold">Style:</span> {viewedProfile.tradingStyle}
                  </p>
                )}
                {viewedProfile.favoritePairs && (
                  <p className="text-slate-700 dark:text-slate-300">
                    <span className="font-semibold">Pairs:</span> {viewedProfile.favoritePairs}
                  </p>
                )}
                {viewedProfile.bio && <p className="text-slate-600 dark:text-slate-400">{viewedProfile.bio}</p>}
              </div>
            )}

            {/* Friendship Action Bar */}
            {viewingProfileUid !== uid && viewedProfile && (
              <div className="flex flex-wrap items-center gap-2">
                {!viewedFriendship && (
                  <button
                    type="button"
                    onClick={async () => {
                      await sendFriendRequest({
                        requesterId: uid,
                        requesterName: myName,
                        requesterUsername: myUsername,
                        requesterPhoto: myPhoto,
                        recipientId: viewedProfile.uid,
                        recipientName: viewedProfile.fullName,
                        recipientUsername: viewedProfile.username,
                        recipientPhoto: viewedProfile.photoDataUrl,
                      });
                      setActionNotice(`Friend request sent to ${viewedProfile.fullName}.`);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Send Friend Request</span>
                  </button>
                )}

                {viewedFriendship?.status === 'PENDING' && viewedFriendship.recipientId === uid && (
                  <button
                    type="button"
                    onClick={() =>
                      respondFriendRequest({
                        pairId: viewedFriendship.id,
                        status: 'ACCEPTED',
                        recipientName: myName,
                        recipientUsername: myUsername,
                        recipientPhoto: myPhoto,
                      })
                    }
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Accept Friend Request</span>
                  </button>
                )}

                {viewedFriendship?.status === 'ACCEPTED' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPairId(viewedFriendship.id);
                      setViewingProfileUid(null);
                      setActiveTab('friends');
                    }}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Open DM ({viewedFriendship.streakCount || 0}🔥)</span>
                  </button>
                )}
              </div>
            )}

            {/* Friend-Gated Private Trading Info (Fasax Section) */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B0E] space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  {viewingProfileUid === uid || viewedPermission?.status === 'APPROVED' ? (
                    <Unlock className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Lock className="w-4 h-4 text-amber-500" />
                  )}
                  <span>Private Trading Info & Stats (Fasax Gate)</span>
                </h4>
              </div>

              {viewingProfileUid !== uid && viewedFriendship?.status !== 'ACCEPTED' && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Become friends first, then request Fasax (permission) from them to view their trading performance.
                </p>
              )}

              {viewingProfileUid !== uid &&
                viewedFriendship?.status === 'ACCEPTED' &&
                viewedPermission?.status !== 'APPROVED' && (
                  <div className="space-y-2.5">
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {viewedPermission?.status === 'PENDING'
                        ? 'Fasax request sent! Waiting for your friend to approve access.'
                        : viewedPermission?.status === 'DENIED'
                        ? 'Your previous Fasax request was denied or revoked.'
                        : 'You are friends! Request permission (Fasax) to unlock their Win Rate, Net P&L, and Pips.'}
                    </p>
                    {viewedPermission?.status !== 'PENDING' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await requestInfoAccess({
                            friendshipId: viewedFriendship.id,
                            ownerUid: viewingProfileUid,
                            ownerName: viewedProfile?.fullName,
                            ownerUsername: viewedProfile?.username,
                            viewerUid: uid,
                            viewerName: myName,
                            viewerUsername: myUsername,
                            viewerPhoto: myPhoto,
                          });
                          setActionNotice('Fasax permission request sent to your friend.');
                        }}
                        className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Request Info Access (Fasax Weydiiso)</span>
                      </button>
                    )}
                  </div>
                )}

              {(viewingProfileUid === uid || viewedPermission?.status === 'APPROVED') && (
                <div>
                  {loadingSharedInfo ? (
                    <p className="text-xs font-mono text-slate-400">Loading verified trading info...</p>
                  ) : !sharedInfo ? (
                    <p className="text-xs text-slate-400">No shared account metrics synced yet.</p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                      <div className="p-2.5 rounded-lg bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.06]">
                        <p className="text-[10px] text-slate-500">Total Trades</p>
                        <p className="font-mono font-bold text-slate-900 dark:text-white">{sharedInfo.totalTrades}</p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.06]">
                        <p className="text-[10px] text-slate-500">Win Rate</p>
                        <p className="font-mono font-bold text-emerald-500">{sharedInfo.winRate.toFixed(1)}%</p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.06]">
                        <p className="text-[10px] text-slate-500">Profit Factor</p>
                        <p className="font-mono font-bold text-sky-500">{sharedInfo.profitFactor.toFixed(2)}</p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.06]">
                        <p className="text-[10px] text-slate-500">Net P&L</p>
                        <p className={`font-mono font-bold ${sharedInfo.netPnl >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                          {sharedInfo.netPnl >= 0 ? '+' : ''}${sharedInfo.netPnl.toFixed(2)}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.06]">
                        <p className="text-[10px] text-slate-500">Net Pips</p>
                        <p className={`font-mono font-bold ${sharedInfo.netPips >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                          {sharedInfo.netPips >= 0 ? '+' : ''}{sharedInfo.netPips.toFixed(1)}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-white dark:bg-[#11141A] border border-slate-200 dark:border-white/[0.06]">
                        <p className="text-[10px] text-slate-500">Best Pair</p>
                        <p className="font-mono font-bold text-slate-900 dark:text-white">{sharedInfo.bestPair || '—'}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
