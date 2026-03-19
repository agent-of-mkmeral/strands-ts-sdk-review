/**
 * LocalStorageStorage — Browser-compatible SnapshotStorage implementation.
 *
 * Implements the @strands-agents/sdk SnapshotStorage interface using the
 * Web Storage API (localStorage). Enables session persistence in the browser
 * without any server-side storage.
 *
 * Storage layout (mirrors the SDK's file/S3 conventions):
 *   strands:<prefix>:<sessionId>:scopes:<scope>:<scopeId>:snapshots:latest
 *   strands:<prefix>:<sessionId>:scopes:<scope>:<scopeId>:snapshots:history:<snapshotId>
 *   strands:<prefix>:<sessionId>:scopes:<scope>:<scopeId>:manifest
 *
 * Limitations:
 *   - localStorage is limited to ~5-10 MB per origin (browser-dependent)
 *   - Data is synchronous but wrapped in async to match the interface
 *   - No cross-tab locking (concurrent writes may conflict)
 */

import type {
  SnapshotStorage,
  SnapshotLocation,
  Snapshot,
  SnapshotManifest,
} from '@strands-agents/sdk';

export interface LocalStorageStorageConfig {
  /** Key prefix for all stored data (default: 'strands-session') */
  prefix?: string;
}

export class LocalStorageStorage implements SnapshotStorage {
  private readonly _prefix: string;

  constructor(config?: LocalStorageStorageConfig) {
    this._prefix = config?.prefix ?? 'strands-session';

    if (typeof localStorage === 'undefined') {
      throw new Error(
        'LocalStorageStorage requires a browser environment with localStorage available'
      );
    }
  }

  // --- Key helpers ---

  private _scopeKey(location: SnapshotLocation): string {
    return `${this._prefix}:${location.sessionId}:scopes:${location.scope}:${location.scopeId}`;
  }

  private _latestKey(location: SnapshotLocation): string {
    return `${this._scopeKey(location)}:snapshots:latest`;
  }

  private _historyKey(location: SnapshotLocation, snapshotId: string): string {
    return `${this._scopeKey(location)}:snapshots:history:${snapshotId}`;
  }

  private _manifestKey(location: SnapshotLocation): string {
    return `${this._scopeKey(location)}:manifest`;
  }

  private _historyPrefix(location: SnapshotLocation): string {
    return `${this._scopeKey(location)}:snapshots:history:`;
  }

  private _sessionPrefix(sessionId: string): string {
    return `${this._prefix}:${sessionId}:`;
  }

  // --- SnapshotStorage interface ---

  async saveSnapshot(params: {
    location: SnapshotLocation;
    snapshotId: string;
    isLatest: boolean;
    snapshot: Snapshot;
  }): Promise<void> {
    const json = JSON.stringify(params.snapshot);

    if (params.isLatest) {
      localStorage.setItem(this._latestKey(params.location), json);
    } else {
      localStorage.setItem(
        this._historyKey(params.location, params.snapshotId),
        json
      );
    }
  }

  async loadSnapshot(params: {
    location: SnapshotLocation;
    snapshotId?: string;
  }): Promise<Snapshot | null> {
    const key = params.snapshotId
      ? this._historyKey(params.location, params.snapshotId)
      : this._latestKey(params.location);

    const raw = localStorage.getItem(key);
    if (!raw) return null;

    try {
      return JSON.parse(raw) as Snapshot;
    } catch {
      console.warn(`[LocalStorageStorage] Failed to parse snapshot at key: ${key}`);
      return null;
    }
  }

  async listSnapshotIds(params: {
    location: SnapshotLocation;
    limit?: number;
    startAfter?: string;
  }): Promise<string[]> {
    const prefix = this._historyPrefix(params.location);
    const ids: string[] = [];

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        const snapshotId = key.slice(prefix.length);
        ids.push(snapshotId);
      }
    }

    // UUID v7 is chronologically sortable via lexicographic sort
    ids.sort();

    // Apply startAfter cursor
    let startIdx = 0;
    if (params.startAfter) {
      const cursorIdx = ids.indexOf(params.startAfter);
      if (cursorIdx >= 0) {
        startIdx = cursorIdx + 1;
      }
    }

    const limit = params.limit ?? 1000;
    return ids.slice(startIdx, startIdx + limit);
  }

  async deleteSession(params: { sessionId: string }): Promise<void> {
    const prefix = this._sessionPrefix(params.sessionId);
    const keysToDelete: string[] = [];

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        keysToDelete.push(key);
      }
    }

    for (const key of keysToDelete) {
      localStorage.removeItem(key);
    }
  }

  async loadManifest(params: {
    location: SnapshotLocation;
  }): Promise<SnapshotManifest> {
    const raw = localStorage.getItem(this._manifestKey(params.location));
    if (raw) {
      try {
        return JSON.parse(raw) as SnapshotManifest;
      } catch {
        // Fall through to default
      }
    }

    return {
      schemaVersion: '1.0',
      updatedAt: new Date().toISOString(),
    };
  }

  async saveManifest(params: {
    location: SnapshotLocation;
    manifest: SnapshotManifest;
  }): Promise<void> {
    localStorage.setItem(
      this._manifestKey(params.location),
      JSON.stringify(params.manifest)
    );
  }

  // --- Utility methods (not in interface, but helpful) ---

  /** Returns the number of localStorage keys used by this prefix */
  getStorageKeyCount(): number {
    let count = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(this._prefix)) {
        count++;
      }
    }
    return count;
  }

  /** Estimates total bytes used by this prefix in localStorage */
  getStorageSizeBytes(): number {
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(this._prefix)) {
        const value = localStorage.getItem(key) ?? '';
        total += key.length * 2 + value.length * 2; // UTF-16
      }
    }
    return total;
  }

  /** Clear ALL data for this prefix */
  clearAll(): void {
    const keysToDelete: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(this._prefix)) {
        keysToDelete.push(key);
      }
    }
    for (const key of keysToDelete) {
      localStorage.removeItem(key);
    }
  }
}
