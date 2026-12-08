// Real-Time Cross-Window Synchronization for Family Feud (Audience Stage & Host Remote)

export interface ActiveGameSyncState {
  gameId: string;
  currentRoundIdx: number;
  revealedByRound: Record<number, boolean[]>; // roundIdx -> array of revealed booleans
  teamAScore: number;
  teamBScore: number;
  teamAName: string;
  teamBName: string;
  roundScore: number;
  strikes: number;
  timestamp: number;
}

export type FeudSyncMessage =
  | { type: 'REVEAL_ANSWER'; roundIdx: number; answerIdx: number; _id?: string }
  | { type: 'HIDE_ANSWER'; roundIdx: number; answerIdx: number; _id?: string }
  | { type: 'TRIGGER_STRIKE'; count: number; guess?: string; _id?: string }
  | { type: 'RESET_STRIKES'; _id?: string }
  | { type: 'UPDATE_SCORES'; teamAScore: number; teamBScore: number; roundScore: number; _id?: string }
  | { type: 'UPDATE_TEAM_NAMES'; teamAName: string; teamBName: string; _id?: string }
  | { type: 'CHANGE_ROUND'; roundIdx: number; _id?: string }
  | { type: 'RESET_ROUND'; roundIdx: number; _id?: string }
  | { type: 'RESET_GAME'; gameId: string; _id?: string }
  | { type: 'PLAY_SFX'; sfx: 'ding' | 'buzz' | 'faceoff' | 'win'; _id?: string }
  | { type: 'SELECT_GAME'; gameId: string; _id?: string }
  | { type: 'REQUEST_STATE'; gameId?: string; _id?: string }
  | { type: 'FULL_STATE'; state: ActiveGameSyncState; _id?: string };

const CHANNEL_NAME = 'family_feud_broadcast_sync';
const STORAGE_EVENT_KEY = 'feud_sync_event';
const STORAGE_STATE_PREFIX = 'cinefeud_active_state_';

let broadcastChannel: BroadcastChannel | null = null;

// Keep track of recent message IDs to prevent double execution (BroadcastChannel + StorageEvent)
const seenMessageIds = new Set<string>();
const recentMsgTimestamps: { id: string; time: number }[] = [];

function recordAndCheckDuplicate(id: string): boolean {
  const now = Date.now();
  // Clean up entries older than 8 seconds
  while (recentMsgTimestamps.length > 0 && now - recentMsgTimestamps[0].time > 8000) {
    const expired = recentMsgTimestamps.shift();
    if (expired) seenMessageIds.delete(expired.id);
  }

  if (seenMessageIds.has(id)) {
    return true; // duplicate!
  }
  seenMessageIds.add(id);
  recentMsgTimestamps.push({ id, time: now });
  return false;
}

export function getSyncChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined') return null;
  if (!broadcastChannel && typeof BroadcastChannel !== 'undefined') {
    try {
      broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
    } catch (e) {
      console.warn('BroadcastChannel not supported, falling back to localStorage', e);
    }
  }
  return broadcastChannel;
}

export function broadcastMessage(msg: FeudSyncMessage) {
  const channel = getSyncChannel();
  const id = msg._id || `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const messageWithId = { ...msg, _id: id, _t: Date.now() };

  // Record so this tab ignores it if echoed back
  seenMessageIds.add(id);
  recentMsgTimestamps.push({ id, time: Date.now() });

  if (channel) {
    try {
      channel.postMessage(messageWithId);
    } catch (e) {
      console.error('Channel postMessage failed', e);
    }
  }

  // Also write to localStorage for cross-window / cross-tab fallback
  try {
    localStorage.setItem(STORAGE_EVENT_KEY, JSON.stringify(messageWithId));
  } catch (e) {
    console.error('Failed to write sync event to localStorage', e);
  }
}

export function subscribeToSync(callback: (msg: FeudSyncMessage) => void): () => void {
  const channel = getSyncChannel();

  const handleChannelMsg = (event: MessageEvent) => {
    if (event.data && event.data.type) {
      const msg = event.data as FeudSyncMessage;
      if (msg._id && recordAndCheckDuplicate(msg._id)) {
        return; // already handled
      }
      callback(msg);
    }
  };

  const handleStorageMsg = (event: StorageEvent) => {
    if (event.key === STORAGE_EVENT_KEY && event.newValue) {
      try {
        const parsed = JSON.parse(event.newValue) as FeudSyncMessage;
        if (parsed && parsed.type) {
          if (parsed._id && recordAndCheckDuplicate(parsed._id)) {
            return; // already handled
          }
          callback(parsed);
        }
      } catch {
        // ignore parse error
      }
    }
  };

  if (channel) {
    channel.addEventListener('message', handleChannelMsg);
  }
  window.addEventListener('storage', handleStorageMsg);

  return () => {
    if (channel) {
      channel.removeEventListener('message', handleChannelMsg);
    }
    window.removeEventListener('storage', handleStorageMsg);
  };
}

// Persistent Active State Helpers
export function saveActiveState(state: ActiveGameSyncState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_STATE_PREFIX + state.gameId, JSON.stringify(state));
  } catch (e) {
    console.error('Failed to save active state', e);
  }
}

export function loadActiveState(gameId: string): ActiveGameSyncState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_STATE_PREFIX + gameId);
    if (raw) {
      return JSON.parse(raw) as ActiveGameSyncState;
    }
  } catch (e) {
    console.error('Failed to load active state', e);
  }
  return null;
}

export function clearActiveState(gameId: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_STATE_PREFIX + gameId);
  } catch (e) {
    console.error('Failed to clear active state', e);
  }
}
