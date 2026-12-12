import { Preferences } from '@capacitor/preferences';
import { idbStorage } from './indexeddb-storage';

/**
 * Unified Storage Wrapper
 * Handles Chrome Extension, Capacitor (Mobile), and Web (IndexedDB/Fallback)
 * Supports both batch (get/set) and atomic (getItem/setItem) operations.
 */

export const storage = {
  /**
   * Get items from storage
   * @param keys String key or Array of keys
   */
  get: async (keys: string | string[]): Promise<any> => {
    const isArray = Array.isArray(keys);
    const keyList = isArray ? keys : [keys];
    const results: Record<string, any> = {};

    // 1. Extension Environment (Universal: Chrome, Edge, Brave, Firefox, Opera)
    const extStorage =
      typeof chrome !== 'undefined' && chrome.storage
        ? chrome.storage.local
        : typeof (window as any).browser !== 'undefined' && (window as any).browser.storage
          ? (window as any).browser.storage.local
          : null;

    if (extStorage) {
      return new Promise((resolve) => {
        extStorage.get(keyList, (result: any) => {
          if (isArray) {
            resolve(result);
          } else {
            resolve(result[keys as string] || null);
          }
        });
      });
    }

    // 2. Web/Mobile - Prioritize IndexedDB (Most robust)
    for (const key of keyList) {
      let value: any = null;

      try {
        // 🛡️ Try IndexedDB first (Source of Truth for Web/PWA)
        value = await idbStorage.getItem(key);
      } catch (e) {
        // Fallback
      }

      // If IndexedDB returned null, try other sources
      if (value === null) {
        try {
          // Try Capacitor Preferences (Native storage on mobile)
          const res = await Preferences.get({ key });
          value = res.value;
        } catch (e) {
          // Final fallback to LocalStorage
          value = localStorage.getItem(key);
        }
      }

      if (value !== null) {
        if (typeof value === 'string') {
          try {
            results[key] = JSON.parse(value);
          } catch (e) {
            results[key] = value;
          }
        } else {
          results[key] = value;
        }
      } else {
        results[key] = null;
      }
    }

    return isArray ? results : results[keyList[0]];
  },

  /**
   * Store items in storage
   * @param items Record of key-value pairs
   */
  set: async (items: Record<string, any>): Promise<void> => {
    // 1. Extension Environment (Universal: Chrome, Edge, Brave, Firefox, Opera)
    const extStorage =
      typeof chrome !== 'undefined' && chrome.storage
        ? chrome.storage.local
        : typeof (window as any).browser !== 'undefined' && (window as any).browser.storage
          ? (window as any).browser.storage.local
          : null;

    if (extStorage) {
      return new Promise((resolve) => {
        extStorage.set(items, () => resolve());
      });
    }

    // 2. Mobile (Capacitor) or Web Fallback (IndexedDB)
    for (const [key, value] of Object.entries(items)) {
      const stringValue = typeof value === 'string' ? value : JSON.stringify(value);

      try {
        // Store in Capacitor
        await Preferences.set({ key, value: stringValue });
      } catch (e) {
        // Fallback
      }

      try {
        // Store in IndexedDB (Primary web storage)
        await idbStorage.setItem(key, value);
      } catch (e) {
        // Safe fallback only if IndexedDB totally fails
        localStorage.setItem(key, stringValue);
      }
    }
  },

  /**
   * Remove items
   */
  remove: async (keys: string | string[]): Promise<void> => {
    const keyList = Array.isArray(keys) ? keys : [keys];

    // 1. Extension Environment (Universal)
    const extStorage =
      typeof chrome !== 'undefined' && chrome.storage
        ? chrome.storage.local
        : typeof (window as any).browser !== 'undefined' && (window as any).browser.storage
          ? (window as any).browser.storage.local
          : null;

    if (extStorage) {
      return new Promise((resolve) => {
        extStorage.remove(keyList, () => resolve());
      });
    }

    // 2. Mobile (Capacitor) or Web Fallback (IndexedDB)
    for (const key of keyList) {
      try {
        await Preferences.remove({ key });
      } catch (e) {
        // Fallback
      }
      try {
        await idbStorage.removeItem(key);
      } catch (e) {
        localStorage.removeItem(key);
      }
    }
  },
};

/**
 * Zustand-compatible Adapter
 */
export const storageAdapter = {
  getItem: async (name: string): Promise<string | null> => {
    const data = await storage.get(name);
    if (data === undefined || data === null) return null;
    // Zustand expects a string. If it's already an object (from JSON.parse in storage.get), stringify it.
    return typeof data === 'string' ? data : JSON.stringify(data);
  },
  setItem: async (name: string, value: string): Promise<void> => {
    // Here value is already a string from Zustand
    await storage.set({ [name]: value });
  },
  removeItem: async (name: string): Promise<void> => {
    await storage.remove(name);
  },
};
