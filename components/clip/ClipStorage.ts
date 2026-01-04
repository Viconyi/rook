import AsyncStorage from '@react-native-async-storage/async-storage';

export type MediaItem = {
  uri: string;
  type: 'image' | 'video' | 'audio' | 'other';
  name?: string;
};

export type ClipObject = {
  id: string;
  title: string;
  history: string;
  media: MediaItem[]; // media URIs with type
  labs: string[]; // URIs
  createdAt: string; // ISO
  linkedPatient?: {
    id?: string;
    ip?: string;
    name?: string;
  } | null;
};

const STORAGE_KEY = 'clip_repository_storage';

export const ClipStorage = {
  async getAllClips(): Promise<ClipObject[]> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsedAny = JSON.parse(raw) as any[];

      // Migration: older entries might have `images: string[]` instead of `media: MediaItem[]`.
      const migrate = (item: any): ClipObject => {
        const base: any = { ...item };
        // If `media` already present and is an array, use it.
        if (Array.isArray(base.media)) {
          return base as ClipObject;
        }

        const images = Array.isArray(base.images) ? base.images : [];
        const media = images.map((uri: string) => {
          const lower = (uri || '').split('?')[0].toLowerCase();
          const ext = lower.split('.').pop() || '';
          const videoExt = ['mp4', 'mov', 'avi', 'mkv', 'webm', '3gp'];
          const audioExt = ['mp3', 'm4a', 'wav', 'aac', 'ogg'];
          const imageExt = ['jpg', 'jpeg', 'png', 'gif', 'heic', 'webp'];
          let type: MediaItem['type'] = 'other';
          if (videoExt.includes(ext)) type = 'video';
          else if (audioExt.includes(ext)) type = 'audio';
          else if (imageExt.includes(ext)) type = 'image';
          else {
            // fallback: try to infer from uri scheme
            if (uri.includes('image')) type = 'image';
            else if (uri.includes('video')) type = 'video';
          }
          return { uri, type } as MediaItem;
        });

        base.media = media;
        // ensure labs exists
        base.labs = Array.isArray(base.labs) ? base.labs : [];
        // remove old images key to avoid duplication
        delete base.images;
        return base as ClipObject;
      };

      const parsed = parsedAny.map(migrate) as ClipObject[];
      // sort by createdAt desc
      return parsed.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (e) {
      console.error('ClipStorage.getAllClips', e);
      return [];
    }
  },

  async saveClip(clip: ClipObject): Promise<void> {
    try {
      const list = await ClipStorage.getAllClips();
      list.unshift(clip);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {
      console.error('ClipStorage.saveClip', e);
      throw e;
    }
  },

  async updateClip(id: string, updatedClip: Partial<ClipObject>): Promise<void> {
    try {
      const list = await ClipStorage.getAllClips();
      const idx = list.findIndex(c => c.id === id);
      if (idx === -1) return;
      const merged = { ...list[idx], ...updatedClip } as ClipObject;
      list[idx] = merged;
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {
      console.error('ClipStorage.updateClip', e);
      throw e;
    }
  },

  async deleteClip(id: string): Promise<void> {
    try {
      const list = await ClipStorage.getAllClips();
      const filtered = list.filter(c => c.id !== id);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    } catch (e) {
      console.error('ClipStorage.deleteClip', e);
      throw e;
    }
  },

  async clearAllClips(): Promise<void> {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      console.error('ClipStorage.clearAllClips', e);
      throw e;
    }
  }
};
