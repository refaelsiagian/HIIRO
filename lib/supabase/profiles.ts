import type { SupabaseClient, User } from '@supabase/supabase-js';
import {
    summarizeStudentProgress,
    type StudentProgressSummary,
    type UserProgressRow,
} from '../../app/utils/curriculumStats';

export type UserRole = 'student' | 'teacher';

export interface UserProfile {
    id: string;
    full_name: string;
    email: string;
    avatar_url?: string | null;
    role: UserRole;
    cohort?: string | null;
}

export interface StudentDashboardRecord {
    id: string;
    fullName: string;
    email: string;
    cohort: string;
    summary: StudentProgressSummary;
    rawRows: UserProgressRow[];
}

export type TeacherDashboardLoadResult =
    | {
          status: 'ready';
          profile: UserProfile;
          students: StudentDashboardRecord[];
          isDemoAvailable: boolean;
      }
    | {
          status: 'schema_missing';
          profile: UserProfile;
          errorDetail: string;
      }
    | {
          status: 'not_teacher';
          profile: UserProfile;
      }
    | {
          status: 'unauthenticated';
          schemaMissing?: boolean;
      };

export function isProfilesTableMissing(error: { code?: string; message?: string } | null | undefined): boolean {
    if (!error) return false;
    const code = error.code || '';
    const msg = (error.message || '').toLowerCase();
    return (
        code === '42P01' ||
        code === 'PGRST205' ||
        msg.includes('could not find the table') ||
        (msg.includes('relation') && msg.includes('profiles') && msg.includes('does not exist'))
    );
}

function getMetadataFallbackRole(user: User): UserRole {
    return user.user_metadata?.role === 'teacher' ? 'teacher' : 'student';
}

function getDisplayNameFromUser(user: User): string {
    return (
        (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name) ||
        (typeof user.user_metadata?.name === 'string' && user.user_metadata.name) ||
        user.email?.split('@')[0] ||
        'Pengguna'
    );
}

/**
 * Ensures the signed-in user has a row in `public.profiles` without ever escalating role.
 * Falls back gracefully when the `profiles` table has not been migrated in Supabase yet.
 */
export async function ensureUserProfile(
    supabase: SupabaseClient,
    user: User
): Promise<{ profile: UserProfile; schemaMissing: boolean }> {
    const fallbackName = getDisplayNameFromUser(user);
    const fallbackEmail = user.email || '';
    const fallbackAvatar = typeof user.user_metadata?.avatar_url === 'string' ? user.user_metadata.avatar_url : null;
    const fallbackRole = getMetadataFallbackRole(user);

    const { data: existing, error: selectError } = await supabase
        .from('profiles')
        .select('id, full_name, email, avatar_url, role, cohort')
        .eq('id', user.id)
        .maybeSingle();

    if (selectError) {
        if (isProfilesTableMissing(selectError)) {
            return {
                profile: {
                    id: user.id,
                    full_name: fallbackName,
                    email: fallbackEmail,
                    avatar_url: fallbackAvatar,
                    role: fallbackRole,
                    cohort: '',
                },
                schemaMissing: true,
            };
        }
        return {
            profile: {
                id: user.id,
                full_name: fallbackName,
                email: fallbackEmail,
                avatar_url: fallbackAvatar,
                role: fallbackRole,
                cohort: '',
            },
            schemaMissing: false,
        };
    }

    if (existing) {
        const resolvedRole: UserRole = existing.role === 'teacher' ? 'teacher' : 'student';
        // Keep name/email fresh without touching `role`
        if (
            (!existing.full_name && fallbackName) ||
            (!existing.email && fallbackEmail) ||
            (!existing.avatar_url && fallbackAvatar)
        ) {
            await supabase
                .from('profiles')
                .update({
                    full_name: existing.full_name || fallbackName,
                    email: existing.email || fallbackEmail,
                    avatar_url: existing.avatar_url || fallbackAvatar,
                })
                .eq('id', user.id);
        }

        return {
            profile: {
                id: existing.id,
                full_name: existing.full_name || fallbackName,
                email: existing.email || fallbackEmail,
                avatar_url: existing.avatar_url || fallbackAvatar,
                role: resolvedRole,
                cohort: existing.cohort || '',
            },
            schemaMissing: false,
        };
    }

    // Insert initial student profile row
    const { data: inserted, error: insertError } = await supabase
        .from('profiles')
        .insert({
            id: user.id,
            full_name: fallbackName,
            email: fallbackEmail,
            avatar_url: fallbackAvatar,
            role: 'student',
        })
        .select('id, full_name, email, avatar_url, role, cohort')
        .single();

    if (insertError) {
        return {
            profile: {
                id: user.id,
                full_name: fallbackName,
                email: fallbackEmail,
                avatar_url: fallbackAvatar,
                role: fallbackRole,
                cohort: '',
            },
            schemaMissing: isProfilesTableMissing(insertError),
        };
    }

    return {
        profile: {
            id: inserted.id,
            full_name: inserted.full_name || fallbackName,
            email: inserted.email || fallbackEmail,
            avatar_url: inserted.avatar_url || fallbackAvatar,
            role: inserted.role === 'teacher' ? 'teacher' : 'student',
            cohort: inserted.cohort || '',
        },
        schemaMissing: false,
    };
}

export async function fetchTeacherDashboardData(supabase: SupabaseClient): Promise<TeacherDashboardLoadResult> {
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return { status: 'unauthenticated' };
    }

    const { profile, schemaMissing } = await ensureUserProfile(supabase, user);

    if (schemaMissing) {
        return {
            status: 'schema_missing',
            profile,
            errorDetail: "Tabel 'public.profiles' belum dibuat di Supabase.",
        };
    }

    if (profile.role !== 'teacher') {
        return {
            status: 'not_teacher',
            profile,
        };
    }

    const [{ data: profileRows, error: profilesErr }, { data: progressRows, error: progressErr }] = await Promise.all([
        supabase
            .from('profiles')
            .select('id, full_name, email, role, cohort')
            .order('full_name', { ascending: true }),
        supabase
            .from('user_progress')
            .select('user_id, stage_key, stars, score, petals, highest_petals, updated_at'),
    ]);

    if (profilesErr) {
        return {
            status: 'schema_missing',
            profile,
            errorDetail: profilesErr.message,
        };
    }

    if (progressErr) {
        return {
            status: 'schema_missing',
            profile,
            errorDetail: `Kebijakan RLS baca untuk pengajar pada 'user_progress' belum aktif: ${progressErr.message}`,
        };
    }

    const rowsByUser = new Map<string, UserProgressRow[]>();
    for (const row of (progressRows || []) as UserProgressRow[]) {
        if (!row.user_id) continue;
        const list = rowsByUser.get(row.user_id) || [];
        list.push(row);
        rowsByUser.set(row.user_id, list);
    }

    const studentProfiles = (profileRows || []).filter(p => p.role !== 'teacher');
    const students: StudentDashboardRecord[] = studentProfiles.map(p => {
        const userRows = rowsByUser.get(p.id) || [];
        return {
            id: p.id,
            fullName: p.full_name || p.email?.split('@')[0] || 'Siswa',
            email: p.email || '-',
            cohort: p.cohort || 'Reguler',
            summary: summarizeStudentProgress(userRows),
            rawRows: userRows,
        };
    });

    return {
        status: 'ready',
        profile,
        students,
        isDemoAvailable: true,
    };
}

function buildRowsFromStageKeys(
    entries: Array<{ stageKey: string; stars: number; score?: number; petals?: number; highestPetals?: number }>,
    updatedAt: string
): UserProgressRow[] {
    return entries.map(item => ({
        stage_key: item.stageKey,
        stars: item.stars,
        score: item.score ?? 10,
        petals: item.petals ?? (item.stars === 3 ? 3 : 0),
        highest_petals: item.highestPetals ?? (item.stars === 3 ? 4 : 0),
        updated_at: updatedAt,
    }));
}

export function getDemoStudentsData(): StudentDashboardRecord[] {
    const stageIds = ['true-false-1', 'true-false-2', 'sequence-1', 'sequence-2', 'find-fill-1'];
    const examStageIds = ['check-truth-1', 'fill-trace-1', 'flip-it-1', 'quick-glance-1'];
    const honshikenIds = ['the-other-one-1', 'wordbuilder-1', 'under-guidance-1', 'textbuilder-1'];
    const mugenIds = ['check-truth-mugen', 'flip-it-mugen', 'quick-glance-mugen', 'find-fill-mugen'];

    const makeGroup = (cat: string, sec: string, grp: string, stars: number, highestPetals: number) =>
        stageIds.map(st => ({ stageKey: `${cat}/${sec}/${grp}/${st}`, stars, petals: stars === 3 ? highestPetals : 0, highestPetals }));

    const makeExam = (cat: string, sec: string, grp: string, stars: number, highestPetals: number) =>
        examStageIds.map(st => ({ stageKey: `${cat}/${sec}/${grp}/${st}`, stars, petals: stars === 3 ? highestPetals : 0, highestPetals }));

    const hGojuon = ['a-gyo', 'k-gyo', 's-gyo', 't-gyo', 'n-gyo', 'h-gyo', 'm-gyo', 'r-gyo', 'yw-gyo'];
    const hDakuon = ['g-gyo', 'z-gyo', 'd-gyo', 'b-gyo', 'p-gyo'];
    const hYoon = ['k-yoon', 's-yoon', 't-yoon', 'n-yoon', 'h-yoon', 'm-yoon', 'r-yoon', 'g-yoon', 'j-yoon', 'b-yoon', 'p-yoon'];
    const kGairaion = ['v-special', 'f-special', 'tw-special'];

    const siswa1Rows = buildRowsFromStageKeys(
        [
            ...hGojuon.flatMap(g => makeGroup('hiragana', 'gojuon', g, 3, 5)),
            ...makeExam('hiragana', 'gojuon', 'shotesto-1', 3, 4),
            ...makeExam('hiragana', 'gojuon', 'shotesto-2', 3, 4),
            ...makeExam('hiragana', 'gojuon', 'shotesto-3', 3, 4),
            ...makeExam('hiragana', 'gojuon', 'shiken-gojuon', 3, 5),
            ...hDakuon.flatMap(g => makeGroup('hiragana', 'dakuon-handakuon', g, 3, 4)),
            ...makeExam('hiragana', 'dakuon-handakuon', 'shotesto-dakuon-1', 3, 4),
            ...makeExam('hiragana', 'dakuon-handakuon', 'shiken-dakuon-handakuon', 3, 4),
            ...hYoon.flatMap(g => makeGroup('hiragana', 'yoon', g, 3, 4)),
            ...makeExam('hiragana', 'yoon', 'shotesto-yoon-1', 3, 3),
            ...makeExam('hiragana', 'yoon', 'shotesto-yoon-2', 3, 3),
            ...makeExam('hiragana', 'yoon', 'shotesto-yoon-3', 3, 3),
            ...makeExam('hiragana', 'yoon', 'shiken-yoon', 3, 5),
            ...honshikenIds.map(st => ({ stageKey: `hiragana/daishiken/daishiken-honshiken/${st}`, stars: 3, score: 12, petals: 3, highestPetals: 4 })),
            ...mugenIds.map((st, idx) => ({ stageKey: `hiragana/daishiken/daishiken-mugen/${st}`, stars: 3, score: 110 + idx * 12, petals: 4, highestPetals: 4 })),
            ...hGojuon.flatMap(g => makeGroup('katakana', 'gojuon', g, 3, 4)),
            ...makeExam('katakana', 'gojuon', 'shiken-gojuon', 3, 4),
            ...hDakuon.flatMap(g => makeGroup('katakana', 'dakuon-handakuon', g, 3, 3)),
            ...makeExam('katakana', 'dakuon-handakuon', 'shiken-dakuon-handakuon', 2, 2),
        ],
        '2026-12-15T09:30:00.000Z'
    );

    const siswa2Rows = buildRowsFromStageKeys(
        [
            ...hGojuon.flatMap(g => makeGroup('hiragana', 'gojuon', g, 3, 4)),
            ...makeExam('hiragana', 'gojuon', 'shiken-gojuon', 3, 4),
            ...hDakuon.flatMap(g => makeGroup('hiragana', 'dakuon-handakuon', g, 2, 2)),
            ...hGojuon.flatMap(g => makeGroup('katakana', 'gojuon', g, 3, 4)),
            ...makeExam('katakana', 'gojuon', 'shiken-gojuon', 3, 3),
            ...hDakuon.flatMap(g => makeGroup('katakana', 'dakuon-handakuon', g, 3, 3)),
            ...makeExam('katakana', 'dakuon-handakuon', 'shiken-dakuon-handakuon', 3, 3),
            ...hYoon.flatMap(g => makeGroup('katakana', 'yoon', g, 3, 3)),
            ...makeExam('katakana', 'yoon', 'shiken-yoon', 3, 3),
            ...kGairaion.flatMap(g => makeGroup('katakana', 'gairaion', g, 3, 4)),
            ...makeExam('katakana', 'gairaion', 'shiken-gairaion', 3, 4),
            ...honshikenIds.map(st => ({ stageKey: `katakana/daishiken/daishiken-honshiken/${st}`, stars: 3, score: 10, petals: 2, highestPetals: 3 })),
            ...mugenIds.map((st, idx) => ({ stageKey: `katakana/daishiken/daishiken-mugen/${st}`, stars: 3, score: 85 + idx * 10, petals: 2, highestPetals: 3 })),
        ],
        '2026-12-15T08:15:00.000Z'
    );

    const siswa3Rows = buildRowsFromStageKeys(
        [
            ...hGojuon.flatMap(g => makeGroup('hiragana', 'gojuon', g, 3, 3)),
            ...makeExam('hiragana', 'gojuon', 'shotesto-1', 3, 3),
            ...makeExam('hiragana', 'gojuon', 'shotesto-2', 2, 2),
            ...makeExam('hiragana', 'gojuon', 'shotesto-3', 3, 2),
            ...makeExam('hiragana', 'gojuon', 'shiken-gojuon', 2, 1),
            ...['g-gyo', 'z-gyo', 'd-gyo'].flatMap(g => makeGroup('hiragana', 'dakuon-handakuon', g, 2, 1)),
            ...['a-gyo', 'k-gyo', 's-gyo', 't-gyo'].flatMap(g => makeGroup('katakana', 'gojuon', g, 3, 2)),
        ],
        '2026-12-14T14:20:00.000Z'
    );

    const siswa4Rows = buildRowsFromStageKeys(
        [
            ...['a-gyo', 'k-gyo', 's-gyo'].flatMap(g => makeGroup('hiragana', 'gojuon', g, 3, 3)),
            ...makeExam('hiragana', 'gojuon', 'shotesto-1', 2, 1),
            ...['t-gyo', 'n-gyo'].flatMap(g => makeGroup('hiragana', 'gojuon', g, 2, 1)),
            ...['a-gyo', 'k-gyo'].flatMap(g => makeGroup('katakana', 'gojuon', g, 2, 1)),
        ],
        '2026-12-13T11:05:00.000Z'
    );

    const siswa5Rows = buildRowsFromStageKeys(
        [
            ...['a-gyo', 'k-gyo'].flatMap(g => makeGroup('hiragana', 'gojuon', g, 2, 1)),
        ],
        '2026-12-12T16:40:00.000Z'
    );

    const demoRaw: Array<{ id: string; fullName: string; email: string; cohort: string; rows: UserProgressRow[] }> = [
        { id: 'demo-1', fullName: 'Aulia Rahmadhani', email: 'aulia.r@kursus.id', cohort: 'N5-Pagi', rows: siswa1Rows },
        { id: 'demo-2', fullName: 'Bima Pratama', email: 'bima.p@kursus.id', cohort: 'N5-Pagi', rows: siswa2Rows },
        { id: 'demo-3', fullName: 'Citra Kusuma', email: 'citra.k@kursus.id', cohort: 'N5-Malam', rows: siswa3Rows },
        { id: 'demo-4', fullName: 'Dimas Wijaya', email: 'dimas.w@kursus.id', cohort: 'N5-Malam', rows: siswa4Rows },
        { id: 'demo-5', fullName: 'Eka Putri Sari', email: 'eka.ps@kursus.id', cohort: 'N5-Akhir Pekan', rows: siswa5Rows },
        { id: 'demo-6', fullName: 'Farhan Nugroho', email: 'farhan.n@kursus.id', cohort: 'N5-Akhir Pekan', rows: [] },
    ];

    return demoRaw.map(s => ({
        id: s.id,
        fullName: s.fullName,
        email: s.email,
        cohort: s.cohort,
        summary: summarizeStudentProgress(s.rows),
        rawRows: s.rows,
    }));
}

