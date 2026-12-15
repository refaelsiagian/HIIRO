import { createClient } from './client';
import { useGameStore } from '../../app/store/useGameStore';

export const GUEST_STORAGE_KEY = 'kanadrill-guest-data';
export const AUTH_MODE_STORAGE_KEY = 'kanadrill-auth-mode';

function isAuthenticatedStorageMode(): boolean {
    if (typeof window === 'undefined') return false;
    return (localStorage.getItem(AUTH_MODE_STORAGE_KEY) || '').startsWith('user:');
}

export function markGuestMode() {
    if (typeof window === 'undefined') return;
    localStorage.setItem(AUTH_MODE_STORAGE_KEY, 'guest');
}

export function markAuthenticatedMode(userId: string) {
    if (typeof window === 'undefined') return;
    localStorage.setItem(AUTH_MODE_STORAGE_KEY, `user:${userId}`);
}

export type ProgressMap = Record<string, Record<string, Record<string, Record<string, { stars: number; score: number }>>>>;
export type PetalsMap = Record<string, Record<string, Record<string, Record<string, number>>>>;

// Helper to count completed stages in a progress object
function countStages(progress: ProgressMap = {}): number {
    let count = 0;
    for (const c in progress) {
        for (const s in progress[c]) {
            for (const g in progress[c][s]) {
                for (const st in progress[c][s][g]) {
                    if (progress[c][s][g][st]?.stars > 0) count++;
                }
            }
        }
    }
    return count;
}

// Retrieve guest data from localStorage. Fresh browser/incognito starts as a new empty guest.
export function getGuestData(): { progress: ProgressMap; petals: PetalsMap; highestPetals: PetalsMap } {
    const emptyGuestState: { progress: ProgressMap; petals: PetalsMap; highestPetals: PetalsMap } = {
        progress: {},
        petals: {},
        highestPetals: {},
    };
    if (typeof window === 'undefined') {
        return emptyGuestState;
    }
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (raw) {
        try {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                const candidate = {
                    progress: parsed.progress || {},
                    petals: parsed.petals || {},
                    highestPetals: parsed.highestPetals || parsed.petals || {},
                };
                if (countStages(candidate.progress) > 0) {
                    return candidate;
                }
            }
        } catch (e) {
            console.error('Failed to parse guest data from localStorage:', e);
        }
    }

    // Fallback rescue: if user played as guest and progress is in Zustand (`kanadrill-storage`)
    // before `kanadrill-guest-data` was written synchronously, preserve it instead of losing it.
    if (!isAuthenticatedStorageMode()) {
        const storeState = useGameStore.getState();
        if (countStages(storeState.progress) > 0) {
            return {
                progress: storeState.progress || {},
                petals: storeState.petals || {},
                highestPetals: storeState.highestPetals || storeState.petals || {},
            };
        }
    }

    return emptyGuestState;
}

export function ensureGuestProgressBackedUp() {
    if (typeof window === 'undefined') return;
    if (!isAuthenticatedStorageMode() && countStages(useGameStore.getState().progress) > 0) {
        saveGuestData();
    }
}

export function saveGuestData(data?: { progress: ProgressMap; petals: PetalsMap; highestPetals?: PetalsMap }) {
    if (typeof window === 'undefined') return;
    const toSave = data || {
        progress: useGameStore.getState().progress,
        petals: useGameStore.getState().petals,
        highestPetals: useGameStore.getState().highestPetals || useGameStore.getState().petals,
    };
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(toSave));
}

// Restores guest data into the active Zustand store
export function restoreGuestData() {
    const data = getGuestData();
    markGuestMode();
    useGameStore.setState({
        progress: data.progress || {},
        petals: data.petals || {},
        highestPetals: data.highestPetals || data.petals || {},
    });
    saveGuestData(data);
}

// Backward compatibility alias
export const backupGuestProgress = saveGuestData;
export const restoreGuestProgress = () => {
    restoreGuestData();
    return true;
};
export const clearGuestBackup = () => {};

export function hasLocalProgress(): boolean {
    const guest = getGuestData();
    return countStages(guest.progress) > 0;
}

export async function checkAccountSyncStatus(): Promise<'existing' | 'new_with_local_data' | 'new_empty'> {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return 'new_empty';

    try {
        const { data: cloudRows, error } = await supabase
            .from('user_progress')
            .select('stage_key')
            .eq('user_id', user.id)
            .limit(1);

        if (error) {
            console.error('Error checking cloud progress:', error);
            if (user.user_metadata?.initialized === true) {
                return 'existing';
            }
            return hasLocalProgress() ? 'new_with_local_data' : 'new_empty';
        }

        const hasCloudData = cloudRows && cloudRows.length > 0;

        if (hasCloudData) {
            return 'existing';
        }

        if (hasLocalProgress()) {
            return 'new_with_local_data';
        }

        return 'new_empty';
    } catch (err) {
        console.error('Failed to check sync status:', err);
        return hasLocalProgress() ? 'new_with_local_data' : 'new_empty';
    }
}

export async function loadCloudProgressIntoStore() {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return;

    markAuthenticatedMode(user.id);

    try {
        const { data: cloudRows, error } = await supabase
            .from('user_progress')
            .select('*')
            .eq('user_id', user.id);

        if (error || !cloudRows) {
            console.error('Error loading cloud progress:', error);
            return;
        }

        const newProgress: Record<string, Record<string, Record<string, Record<string, { stars: number; score: number }>>>> = {};
        const newPetals: Record<string, Record<string, Record<string, Record<string, number>>>> = {};
        const newHighestPetals: Record<string, Record<string, Record<string, Record<string, number>>>> = {};

        for (const row of cloudRows) {
            const parts = row.stage_key.split('/');
            if (parts.length !== 4) continue;
            const [cat, sec, grp, stg] = parts;

            newProgress[cat] = { ...(newProgress[cat] || {}) };
            newProgress[cat][sec] = { ...(newProgress[cat][sec] || {}) };
            newProgress[cat][sec][grp] = { ...(newProgress[cat][sec][grp] || {}) };
            newProgress[cat][sec][grp][stg] = { stars: row.stars, score: row.score };

            newPetals[cat] = { ...(newPetals[cat] || {}) };
            newPetals[cat][sec] = { ...(newPetals[cat][sec] || {}) };
            newPetals[cat][sec][grp] = { ...(newPetals[cat][sec][grp] || {}) };
            newPetals[cat][sec][grp][stg] = row.petals || 0;

            newHighestPetals[cat] = { ...(newHighestPetals[cat] || {}) };
            newHighestPetals[cat][sec] = { ...(newHighestPetals[cat][sec] || {}) };
            newHighestPetals[cat][sec][grp] = { ...(newHighestPetals[cat][sec][grp] || {}) };
            newHighestPetals[cat][sec][grp][stg] = row.highest_petals ?? row.petals ?? 0;
        }

        useGameStore.setState({
            progress: newProgress,
            petals: newPetals,
            highestPetals: newHighestPetals,
        });
    } catch (err) {
        console.error('Failed to load cloud progress:', err);
    }
}

export async function transferLocalProgressToCloud() {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return;

    try {
        const guest = getGuestData();
        const upserts: Array<{
            user_id: string;
            stage_key: string;
            stars: number;
            score: number;
            petals: number;
            highest_petals: number;
            updated_at: string;
        }> = [];

        // Always include __init__ marker so cloudRows > 0
        upserts.push({
            user_id: user.id,
            stage_key: '__init__',
            stars: 0,
            score: 0,
            petals: 0,
            highest_petals: 0,
            updated_at: new Date().toISOString(),
        });

        for (const cat in guest.progress) {
            for (const sec in guest.progress[cat]) {
                for (const grp in guest.progress[cat][sec]) {
                    for (const stg in guest.progress[cat][sec][grp]) {
                        const item = guest.progress[cat][sec][grp][stg];
                        if (item && item.stars > 0) {
                            const currentPetals = guest.petals?.[cat]?.[sec]?.[grp]?.[stg] || 0;
                            const highestCount = guest.highestPetals?.[cat]?.[sec]?.[grp]?.[stg] || currentPetals;
                            upserts.push({
                                user_id: user.id,
                                stage_key: `${cat}/${sec}/${grp}/${stg}`,
                                stars: item.stars,
                                score: item.score,
                                petals: currentPetals,
                                highest_petals: highestCount,
                                updated_at: new Date().toISOString(),
                            });
                        }
                    }
                }
            }
        }

        if (upserts.length > 0) {
            const { error: upsertErr } = await supabase.from('user_progress').upsert(upserts, {
                onConflict: 'user_id,stage_key',
            });
            if (upsertErr) {
                console.error('Failed to upsert migrated guest progress:', upsertErr);
            }
        }

        await supabase.auth.updateUser({
            data: { initialized: true }
        });

        markAuthenticatedMode(user.id);

        // Set store to guest data since user chose to migrate it to this account
        useGameStore.setState({
            progress: guest.progress,
            petals: guest.petals,
            highestPetals: guest.highestPetals || guest.petals,
        });
    } catch (err) {
        console.error('Failed to transfer local progress to cloud:', err);
    }
}

export async function startAnewFresh() {
    // 1. Ensure guest data is securely preserved before clearing active store
    ensureGuestProgressBackedUp();

    // 2. Reset active store for this account
    useGameStore.getState().resetProgress();

    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return;

    markAuthenticatedMode(user.id);

    try {
        const { error: initErr } = await supabase.from('user_progress').upsert({
            user_id: user.id,
            stage_key: '__init__',
            stars: 0,
            score: 0,
            petals: 0,
            highest_petals: 0,
            updated_at: new Date().toISOString(),
        }, {
            onConflict: 'user_id,stage_key',
        });
        if (initErr) {
            console.error('Failed to write __init__ row:', initErr);
        }

        await supabase.auth.updateUser({
            data: { initialized: true }
        });
    } catch (err) {
        console.error('Failed to record account initialization:', err);
    }
}

export async function saveStageProgressToCloud(
    category: string,
    section: string,
    group: string,
    stage: string,
    stars: number,
    score: number,
    petals: number,
    highestPetals?: number
) {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        // Playing as guest: persist directly to guest storage!
        markGuestMode();
        saveGuestData();
        return;
    }

    markAuthenticatedMode(user.id);

    const stageKey = `${category}/${section}/${group}/${stage}`;

    try {
        const { error } = await supabase.from('user_progress').upsert({
            user_id: user.id,
            stage_key: stageKey,
            stars,
            score,
            petals,
            highest_petals: highestPetals ?? petals,
            updated_at: new Date().toISOString(),
        }, {
            onConflict: 'user_id,stage_key',
        });
        if (error) {
            console.error('Failed to save stage to cloud (supabase error):', error);
        }
    } catch (err) {
        console.error('Failed to save stage to cloud:', err);
    }
}
