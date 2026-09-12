// Real-Time Cross-Window Synchronization for Family Feud (Audience Stage & Host Remote)

export type FeudSyncMessage =
  | { type: 'REVEAL_ANSWER'; roundIdx: number; answerIdx: number }
  | { type: 'HIDE_ANSWER'; roundIdx: number; answerIdx: number }
  | { type: 'TRIGGER_STRIKE'; count: number; guess?: string }
  | { type: 'RESET_STRIKES' }
  | { type: 'UPDATE_SCORES'; teamAScore: number; teamBScore: number; roundScore: number }
  | { type: 'UPDATE_TEAM_NAMES'; teamAName: string; teamBName: string }
  | { type: 'CHANGE_ROUND'; roundIdx: number }
  | { type: 'RESET_ROUND'; roundIdx: number }
  | { type: 'PLAY_SFX'; sfx: 'ding' | 'buzz' | 'faceoff' | 'win' }
  | { type: 'SELECT_GAME'; gameId: string };

const CHANNEL_NAME = 'family_feud_broadcast_sync';

let broadcastChannel: BroadcastChannel | null = null;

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
  if (channel) {
    channel.postMessage(msg);
  }
  // Also write to localStorage for fallback and persistence
  try {
    localStorage.setItem('feud_sync_event', JSON.stringify({ ...msg, _t: Date.now() }));
  } catch (e) {
    console.error('Failed to broadcast message', e);
  }
}

export function subscribeToSync(callback: (msg: FeudSyncMessage) => void): () => void {
  const channel = getSyncChannel();

  const handleChannelMsg = (event: MessageEvent) => {
    if (event.data && event.data.type) {
      callback(event.data as FeudSyncMessage);
    }
  };

  const handleStorageMsg = (event: StorageEvent) => {
    if (event.key === 'feud_sync_event' && event.newValue) {
      try {
        const parsed = JSON.parse(event.newValue);
        callback(parsed as FeudSyncMessage);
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
