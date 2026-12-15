import { SECTIONS_CONFIG } from '../data/levels/index';
import typesDataRaw from '../data/types.json';
import groupsDataRaw from '../data/groups.json';

export type KanaCategory = 'hiragana' | 'katakana';

export interface ProgressEntry {
    stars: number;
    score: number;
}

export type NestedProgress = Record<string, Record<string, Record<string, Record<string, ProgressEntry>>>>;
export type NestedPetals = Record<string, Record<string, Record<string, Record<string, number>>>>;

export interface UserProgressRow {
    user_id?: string;
    stage_key: string;
    stars: number;
    score: number;
    petals: number;
    highest_petals: number;
    updated_at?: string;
}

export interface CategoryMetrics {
    totalStages: number;
    maxStars: number;
    maxPetals: number;
    completedStages: number;
    totalStars: number;
    totalHighestPetals: number;
    percentStages: number;
    percentStars: number;
    percentPetals: number;
    activeGroupId: string;
    activeGroupName: string;
    shotestoPassed: number;
    shotestoTotal: number;
    shikenPassed: number;
    shikenTotal: number;
    honshikenPassed: boolean;
    honshikenStars: number;
    mugenBestScore: number;
    mugenStars: number;
}

export interface StudentProgressSummary {
    hiragana: CategoryMetrics;
    katakana: CategoryMetrics;
    overallStars: number;
    overallHighestPetals: number;
    overallPercentStages: number;
    mugenBestOverall: number;
    lastUpdatedAt: string | null;
}

interface RawTypeRow {
    id: string;
    category: string;
}

interface RawGroupRow {
    id: string;
    category: string;
    display_name: string;
}

const typesData = typesDataRaw as RawTypeRow[];
const groupsData = groupsDataRaw as RawGroupRow[];

export function getCategorySectionIds(category: KanaCategory): string[] {
    return [
        ...typesData.filter(t => t.category === category).map(t => t.id),
        'daishiken',
    ];
}

export function getCategoryTotalStages(category: KanaCategory): number {
    return getCategorySectionIds(category).reduce((sum, secId) => {
        const secDef = SECTIONS_CONFIG[secId];
        if (!secDef) return sum;
        return sum + secDef.groups.reduce((gSum, grp) => gSum + grp.gameModes.length, 0);
    }, 0);
}

export function resolveGroupDisplayName(category: KanaCategory, groupId: string): string {
    const rawGroup = groupsData.find(g => g.id === groupId && g.category === category);
    if (rawGroup) return rawGroup.display_name;

    for (const secDef of Object.values(SECTIONS_CONFIG)) {
        const found = secDef.groups.find(g => g.id === groupId);
        if (found?.displayName) return found.displayName;
    }

    return groupId
        .split('-')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join('-');
}

export function computeCategoryMetrics(
    category: KanaCategory,
    progress: NestedProgress = {},
    petals: NestedPetals = {},
    highestPetals: NestedPetals = {}
): CategoryMetrics {
    const catProgress = progress?.[category] || {};
    const catPetals = petals?.[category] || {};
    const catHighestPetals = highestPetals?.[category] || catPetals;

    let totalStars = 0;
    let completedStages = 0;
    let totalHighestPetals = 0;
    let activeGroupId = '';

    for (const sec in catProgress) {
        for (const grp in catProgress[sec]) {
            for (const stg in catProgress[sec][grp]) {
                const item = catProgress[sec][grp][stg];
                if (item?.stars > 0) {
                    completedStages++;
                    totalStars += item.stars;
                    activeGroupId = grp;
                }
            }
        }
    }

    for (const sec in catHighestPetals) {
        for (const grp in catHighestPetals[sec]) {
            for (const stg in catHighestPetals[sec][grp]) {
                totalHighestPetals += Math.min(5, catHighestPetals[sec][grp][stg] || 0);
            }
        }
    }

    let shotestoTotal = 0;
    let shotestoPassed = 0;
    let shikenTotal = 0;
    let shikenPassed = 0;
    let honshikenPassed = false;
    let honshikenStars = 0;
    let mugenBestScore = 0;
    let mugenStars = 0;

    for (const secId of getCategorySectionIds(category)) {
        const secDef = SECTIONS_CONFIG[secId];
        if (!secDef) continue;

        for (const grp of secDef.groups) {
            const grpProgress = catProgress[secId]?.[grp.id] || {};
            if (grp.tier === 'shotesto') {
                shotestoTotal++;
                const allPassed = grp.gameModes.every(st => (grpProgress[st.id]?.stars || 0) > 0);
                if (allPassed) shotestoPassed++;
            } else if (grp.tier === 'shiken') {
                shikenTotal++;
                const allPassed = grp.gameModes.every(st => (grpProgress[st.id]?.stars || 0) > 0);
                if (allPassed) shikenPassed++;
            } else if (grp.id === 'daishiken-honshiken') {
                const allPassed = grp.gameModes.every(st => (grpProgress[st.id]?.stars || 0) > 0);
                honshikenPassed = allPassed;
                honshikenStars = grp.gameModes.reduce((acc, st) => acc + (grpProgress[st.id]?.stars || 0), 0);
            } else if (grp.id === 'daishiken-mugen') {
                for (const st of grp.gameModes) {
                    const stItem = grpProgress[st.id];
                    if (stItem) {
                        mugenStars += stItem.stars || 0;
                        if ((stItem.score || 0) > mugenBestScore) {
                            mugenBestScore = stItem.score || 0;
                        }
                    }
                }
            }
        }
    }

    const totalStages = getCategoryTotalStages(category);
    const maxStars = totalStages * 3;
    const maxPetals = totalStages * 5;

    return {
        totalStages,
        maxStars,
        maxPetals,
        completedStages,
        totalStars,
        totalHighestPetals,
        percentStages: totalStages > 0 ? Math.min(100, Math.floor((completedStages / totalStages) * 100)) : 0,
        percentStars: maxStars > 0 ? Math.min(100, Math.floor((totalStars / maxStars) * 100)) : 0,
        percentPetals: maxPetals > 0 ? Math.min(100, Math.floor((totalHighestPetals / maxPetals) * 100)) : 0,
        activeGroupId,
        activeGroupName: activeGroupId ? resolveGroupDisplayName(category, activeGroupId) : '',
        shotestoPassed,
        shotestoTotal,
        shikenPassed,
        shikenTotal,
        honshikenPassed,
        honshikenStars,
        mugenBestScore,
        mugenStars,
    };
}

export function buildNestedMapsFromRows(rows: UserProgressRow[]): {
    progress: NestedProgress;
    petals: NestedPetals;
    highestPetals: NestedPetals;
    lastUpdatedAt: string | null;
} {
    const progress: NestedProgress = {};
    const petals: NestedPetals = {};
    const highestPetals: NestedPetals = {};
    let lastUpdatedAt: string | null = null;

    for (const row of rows) {
        if (row.updated_at && (!lastUpdatedAt || row.updated_at > lastUpdatedAt)) {
            lastUpdatedAt = row.updated_at;
        }
        const parts = row.stage_key.split('/');
        if (parts.length !== 4) continue;
        const [cat, sec, grp, stg] = parts;

        progress[cat] = progress[cat] || {};
        progress[cat][sec] = progress[cat][sec] || {};
        progress[cat][sec][grp] = progress[cat][sec][grp] || {};
        progress[cat][sec][grp][stg] = { stars: row.stars || 0, score: row.score || 0 };

        petals[cat] = petals[cat] || {};
        petals[cat][sec] = petals[cat][sec] || {};
        petals[cat][sec][grp] = petals[cat][sec][grp] || {};
        petals[cat][sec][grp][stg] = row.petals || 0;

        highestPetals[cat] = highestPetals[cat] || {};
        highestPetals[cat][sec] = highestPetals[cat][sec] || {};
        highestPetals[cat][sec][grp] = highestPetals[cat][sec][grp] || {};
        highestPetals[cat][sec][grp][stg] = row.highest_petals ?? row.petals ?? 0;
    }

    return { progress, petals, highestPetals, lastUpdatedAt };
}

export function summarizeStudentProgress(rows: UserProgressRow[]): StudentProgressSummary {
    const { progress, petals, highestPetals, lastUpdatedAt } = buildNestedMapsFromRows(rows);
    const hiragana = computeCategoryMetrics('hiragana', progress, petals, highestPetals);
    const katakana = computeCategoryMetrics('katakana', progress, petals, highestPetals);

    const totalCombinedStages = hiragana.totalStages + katakana.totalStages;
    const completedCombined = hiragana.completedStages + katakana.completedStages;

    return {
        hiragana,
        katakana,
        overallStars: hiragana.totalStars + katakana.totalStars,
        overallHighestPetals: hiragana.totalHighestPetals + katakana.totalHighestPetals,
        overallPercentStages:
            totalCombinedStages > 0 ? Math.min(100, Math.floor((completedCombined / totalCombinedStages) * 100)) : 0,
        mugenBestOverall: Math.max(hiragana.mugenBestScore, katakana.mugenBestScore),
        lastUpdatedAt,
    };
}

