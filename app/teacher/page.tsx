"use client";

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    Users,
    Download,
    Printer,
    Search,
    RefreshCw,
    Award,
    Trophy,
    BookOpen,
    LogOut,
    Copy,
    Check,
    ShieldAlert,
    Sparkles,
    Eye,
    X,
    ChevronRight,
} from 'lucide-react';
import { createClient } from '../../lib/supabase/client';
import { restoreGuestData } from '../../lib/supabase/syncProgress';
import {
    fetchTeacherDashboardData,
    getDemoStudentsData,
    type StudentDashboardRecord,
    type UserProfile,
} from '../../lib/supabase/profiles';
import {
    buildNestedMapsFromRows,
    getCategorySectionIds,
    type KanaCategory,
} from '../utils/curriculumStats';
import { SECTIONS_CONFIG } from '../data/levels/index';

type StatusFilter = 'all' | 'honshiken' | 'shiken' | 'learning' | 'not_started';
type SortOption = 'progress' | 'stars' | 'petals' | 'mugen' | 'name';

const SETUP_SQL_SNIPPET = `-- 1. Jalankan isi file supabase/migrations/teacher_profiles.sql di Supabase SQL Editor
-- 2. Setelah akun Google pengajar login minimal sekali, jalankan perintah ini:
UPDATE public.profiles
SET role = 'teacher'
WHERE email = 'email_pengajar@gmail.com';`;

function escapeCsvCell(value: string | number): string {
    const str = String(value);
    if (/[",\n\r]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

function formatDateId(iso: string | null): string {
    if (!iso) return 'Belum ada aktivitas';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return 'Belum ada aktivitas';
    return date.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
}

interface StudentDetailModalProps {
    student: StudentDashboardRecord | null;
    onClose: () => void;
}

const StudentDetailModal: React.FC<StudentDetailModalProps> = ({ student, onClose }) => {
    if (!student) return null;

    const maps = buildNestedMapsFromRows(student.rawRows);

    const renderCategoryBreakdown = (category: KanaCategory, title: string) => {
        const secIds = getCategorySectionIds(category);
        return (
            <div className="bg-[#FFF5F2] border border-[#DF7956]/20 rounded-2xl p-4">
                <h4 className="font-arbutus text-lg text-[#5C3A21] mb-3">{title}</h4>
                <div className="space-y-2.5">
                    {secIds.map(secId => {
                        const secDef = SECTIONS_CONFIG[secId];
                        if (!secDef) return null;
                        let totalStages = 0;
                        let completedStages = 0;
                        let stars = 0;
                        let maxStars = 0;

                        for (const grp of secDef.groups) {
                            const grpProg = maps.progress[category]?.[secId]?.[grp.id] || {};
                            totalStages += grp.gameModes.length;
                            maxStars += grp.gameModes.length * 3;
                            for (const st of grp.gameModes) {
                                const entry = grpProg[st.id];
                                if (entry && entry.stars > 0) {
                                    completedStages++;
                                    stars += entry.stars;
                                }
                            }
                        }

                        const pct = totalStages > 0 ? Math.round((completedStages / totalStages) * 100) : 0;

                        return (
                            <div key={secId} className="bg-white/85 rounded-xl p-3 border border-[#DF7956]/15">
                                <div className="flex items-center justify-between text-xs sm:text-sm font-outfit mb-1.5">
                                    <span className="font-bold text-[#5C3A21]">
                                        {secDef.displayName.replace('\n', ' & ')}
                                    </span>
                                    <span className="text-[#5C3A21]/75">
                                        {completedStages}/{totalStages} tahap ({pct}%) • ★ {stars}/{maxStars}
                                    </span>
                                </div>
                                <div className="w-full h-2 rounded-full bg-[#DF7956]/15 overflow-hidden">
                                    <div
                                        className="h-full rounded-full bg-[#DF7956]"
                                        style={{ width: `${pct}%` }}
                                    />
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };

    return (
        <div
            className="no-print fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm animate-fadein"
            onClick={onClose}
        >
            <div
                className="w-full max-w-3xl max-h-[88vh] overflow-y-auto bg-white border-2 border-[#DF7956]/35 rounded-3xl p-5 sm:p-7 shadow-2xl text-[#5C3A21] relative animate-popup"
                onClick={e => e.stopPropagation()}
            >
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Tutup detail siswa"
                    className="absolute top-4 right-4 p-2 rounded-full hover:bg-black/5 text-[#5C3A21]/60 cursor-pointer"
                >
                    <X className="w-5 h-5" />
                </button>

                <div className="mb-5 pr-8">
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#DF7956]/15 text-[#DF7956] font-outfit mb-1">
                        {student.cohort || 'Reguler'}
                    </span>
                    <h3 className="font-arbutus text-2xl sm:text-3xl">{student.fullName}</h3>
                    <p className="font-outfit text-xs sm:text-sm text-[#5C3A21]/70">
                        {student.email} • Aktivitas terakhir: {formatDateId(student.summary.lastUpdatedAt)}
                    </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5 font-outfit">
                    <div className="bg-[#FFF5F2] rounded-2xl p-3 border border-[#DF7956]/20">
                        <span className="text-[11px] text-[#5C3A21]/65 block">Total Bintang</span>
                        <span className="text-xl font-black text-[#D97706]">★ {student.summary.overallStars}</span>
                    </div>
                    <div className="bg-[#FFF5F2] rounded-2xl p-3 border border-[#DF7956]/20">
                        <span className="text-[11px] text-[#5C3A21]/65 block">Kelopak Tertinggi</span>
                        <span className="text-xl font-black text-[#DF7956]">🌸 {student.summary.overallHighestPetals}</span>
                    </div>
                    <div className="bg-[#FFF5F2] rounded-2xl p-3 border border-[#DF7956]/20">
                        <span className="text-[11px] text-[#5C3A21]/65 block">Honshiken</span>
                        <span className="text-sm font-bold text-[#7D4E94]">
                            H: {student.summary.hiragana.honshikenPassed ? 'Lulus' : `${student.summary.hiragana.honshikenStars}/12 ★`}
                            {' · '}
                            K: {student.summary.katakana.honshikenPassed ? 'Lulus' : `${student.summary.katakana.honshikenStars}/12 ★`}
                        </span>
                    </div>
                    <div className="bg-[#FFF5F2] rounded-2xl p-3 border border-[#DF7956]/20">
                        <span className="text-[11px] text-[#5C3A21]/65 block">Skor Terbaik Mugen</span>
                        <span className="text-xl font-black text-[#7D4E94]">{student.summary.mugenBestOverall}</span>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {renderCategoryBreakdown('hiragana', 'Progres Hiragana')}
                    {renderCategoryBreakdown('katakana', 'Progres Katakana')}
                </div>
            </div>
        </div>
    );
};

const TeacherDashboardPage: React.FC = () => {
    const router = useRouter();
    const supabase = useMemo(() => createClient(), []);

    const [loading, setLoading] = useState(true);
    const [loadState, setLoadState] = useState<'ready' | 'schema_missing' | 'not_teacher' | 'unauthenticated'>('loading' as 'ready');
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [errorDetail, setErrorDetail] = useState('');
    const [liveStudents, setLiveStudents] = useState<StudentDashboardRecord[]>([]);
    const [isDemoMode, setIsDemoMode] = useState(false);

    const [searchQuery, setSearchQuery] = useState('');
    const [cohortFilter, setCohortFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
    const [sortBy, setSortBy] = useState<SortOption>('progress');
    const [selectedStudent, setSelectedStudent] = useState<StudentDashboardRecord | null>(null);
    const [copiedSql, setCopiedSql] = useState(false);

    const demoStudents = useMemo(() => getDemoStudentsData(), []);

    const applyDashboardResult = useCallback((result: Awaited<ReturnType<typeof fetchTeacherDashboardData>>) => {
        if (result.status === 'ready') {
            setLoadState('ready');
            setProfile(result.profile);
            setLiveStudents(result.students);
            setErrorDetail('');
        } else if (result.status === 'schema_missing') {
            setLoadState('schema_missing');
            setProfile(result.profile);
            setErrorDetail(result.errorDetail);
        } else if (result.status === 'not_teacher') {
            setLoadState('not_teacher');
            setProfile(result.profile);
        } else {
            setLoadState('unauthenticated');
            setProfile(null);
        }
        setLoading(false);
    }, []);

    const loadDashboard = useCallback(async () => {
        setLoading(true);
        const result = await fetchTeacherDashboardData(supabase);
        applyDashboardResult(result);
    }, [supabase, applyDashboardResult]);

    useEffect(() => {
        let cancelled = false;
        fetchTeacherDashboardData(supabase).then(result => {
            if (!cancelled) {
                applyDashboardResult(result);
            }
        });
        return () => {
            cancelled = true;
        };
    }, [supabase, applyDashboardResult]);

    const handleTeacherLogin = async () => {
        await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: `${window.location.origin}/auth/callback?next=/teacher`,
            },
        });
    };

    const handleLogout = async () => {
        await supabase.auth.signOut();
        restoreGuestData();
        router.replace('/');
    };

    const handleCopySql = async () => {
        try {
            await navigator.clipboard.writeText(SETUP_SQL_SNIPPET);
            setCopiedSql(true);
            setTimeout(() => setCopiedSql(false), 2000);
        } catch {
            // Clipboard may be unavailable in restricted contexts
        }
    };

    const activeStudents = useMemo(() => {
        if (isDemoMode) return demoStudents;
        if (loadState === 'ready') return liveStudents;
        return [];
    }, [isDemoMode, demoStudents, loadState, liveStudents]);

    const cohorts = useMemo(() => {
        const set = new Set<string>();
        for (const s of activeStudents) {
            if (s.cohort) set.add(s.cohort);
        }
        return Array.from(set).sort();
    }, [activeStudents]);

    const filteredStudents = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();

        const filtered = activeStudents.filter(student => {
            if (q) {
                const matchesText =
                    student.fullName.toLowerCase().includes(q) ||
                    student.email.toLowerCase().includes(q) ||
                    student.cohort.toLowerCase().includes(q);
                if (!matchesText) return false;
            }

            if (cohortFilter !== 'all' && student.cohort !== cohortFilter) {
                return false;
            }

            const { hiragana, katakana, overallStars } = student.summary;
            if (statusFilter === 'honshiken') {
                return hiragana.honshikenPassed || katakana.honshikenPassed;
            }
            if (statusFilter === 'shiken') {
                return hiragana.shikenPassed > 0 || katakana.shikenPassed > 0;
            }
            if (statusFilter === 'learning') {
                return overallStars > 0 && !hiragana.honshikenPassed && !katakana.honshikenPassed;
            }
            if (statusFilter === 'not_started') {
                return overallStars === 0;
            }

            return true;
        });

        return [...filtered].sort((a, b) => {
            if (sortBy === 'name') return a.fullName.localeCompare(b.fullName, 'id');
            if (sortBy === 'stars') return b.summary.overallStars - a.summary.overallStars;
            if (sortBy === 'petals') return b.summary.overallHighestPetals - a.summary.overallHighestPetals;
            if (sortBy === 'mugen') return b.summary.mugenBestOverall - a.summary.mugenBestOverall;
            return b.summary.overallPercentStages - a.summary.overallPercentStages;
        });
    }, [activeStudents, searchQuery, cohortFilter, statusFilter, sortBy]);

    const classStats = useMemo(() => {
        const count = filteredStudents.length;
        if (count === 0) {
            return {
                totalStudents: 0,
                avgHiragana: 0,
                avgKatakana: 0,
                shikenOrHonshikenCount: 0,
                topMugenScore: 0,
                topMugenHolder: '-',
            };
        }

        let sumH = 0;
        let sumK = 0;
        let examPassCount = 0;
        let topMugenScore = 0;
        let topMugenHolder = '-';

        for (const st of filteredStudents) {
            sumH += st.summary.hiragana.percentStages;
            sumK += st.summary.katakana.percentStages;
            if (
                st.summary.hiragana.shikenPassed > 0 ||
                st.summary.katakana.shikenPassed > 0 ||
                st.summary.hiragana.honshikenPassed ||
                st.summary.katakana.honshikenPassed
            ) {
                examPassCount++;
            }
            if (st.summary.mugenBestOverall > topMugenScore) {
                topMugenScore = st.summary.mugenBestOverall;
                topMugenHolder = st.fullName;
            }
        }

        return {
            totalStudents: count,
            avgHiragana: Math.round(sumH / count),
            avgKatakana: Math.round(sumK / count),
            shikenOrHonshikenCount: examPassCount,
            topMugenScore,
            topMugenHolder,
        };
    }, [filteredStudents]);

    const handleExportCsv = () => {
        const headers = [
            'Nama Lengkap',
            'Email',
            'Kelas/Cohort',
            'Hiragana (%)',
            'Hiragana Tahap',
            'Katakana (%)',
            'Katakana Tahap',
            'Total Bintang',
            'Total Kelopak Tertinggi',
            'Shiken Hiragana',
            'Shiken Katakana',
            'Honshiken Hiragana',
            'Honshiken Katakana',
            'Skor Terbaik Mugen',
            'Aktivitas Terakhir',
        ];

        const rows = filteredStudents.map(st => {
            const h = st.summary.hiragana;
            const k = st.summary.katakana;
            return [
                st.fullName,
                st.email,
                st.cohort || 'Reguler',
                `${h.percentStages}%`,
                `${h.completedStages}/${h.totalStages}`,
                `${k.percentStages}%`,
                `${k.completedStages}/${k.totalStages}`,
                st.summary.overallStars,
                st.summary.overallHighestPetals,
                `${h.shikenPassed}/${h.shikenTotal}`,
                `${k.shikenPassed}/${k.shikenTotal}`,
                h.honshikenPassed ? 'Lulus' : `${h.honshikenStars}/12`,
                k.honshikenPassed ? 'Lulus' : `${k.honshikenStars}/12`,
                st.summary.mugenBestOverall,
                formatDateId(st.summary.lastUpdatedAt),
            ]
                .map(escapeCsvCell)
                .join(',');
        });

        const csvContent = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const today = new Date().toISOString().slice(0, 10);
        link.href = url;
        link.setAttribute('download', `rekap-progres-hiiro-${today}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const handlePrintPdf = () => {
        window.print();
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center font-outfit text-[#5C3A21]/60 text-base">
                Memuat Dashboard Pengajar...
            </div>
        );
    }

    // Access-denied card for real student accounts when schema is live
    if (loadState === 'not_teacher' && profile) {
        return (
            <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 font-sans text-[#5C3A21]">
                <div className="w-full max-w-lg bg-white/90 backdrop-blur-sm border-2 border-[#DF7956]/35 rounded-3xl p-6 sm:p-8 shadow-2xl text-center">
                    <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto mb-4">
                        <ShieldAlert className="w-7 h-7" />
                    </div>
                    <h1 className="font-arbutus text-2xl sm:text-3xl mb-2">Akses Khusus Pengajar</h1>
                    <p className="font-outfit text-sm text-[#5C3A21]/80 leading-relaxed mb-5">
                        Akun <strong>{profile.email || profile.full_name}</strong> saat ini terdaftar dengan peran{' '}
                        <span className="px-2 py-0.5 rounded-full bg-[#DF7956]/15 text-[#DF7956] font-bold text-xs uppercase">
                            student
                        </span>
                        . Halaman rekap kelas hanya dapat dibuka oleh akun pengajar.
                    </p>

                    <div className="bg-[#FFF5F2] border border-[#DF7956]/25 rounded-2xl p-4 text-left font-outfit text-xs mb-6">
                        <p className="font-bold text-[#5C3A21] mb-1.5">
                            Jika ini akun pengajar lembaga Anda, ubah peran di Supabase SQL Editor:
                        </p>
                        <pre className="bg-white/90 border border-[#DF7956]/20 rounded-xl p-2.5 overflow-x-auto text-[11px] text-[#5C3A21]">
                            {`UPDATE public.profiles SET role = 'teacher' WHERE email = '${profile.email || 'email@anda.com'}';`}
                        </pre>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3 justify-center">
                        <Link
                            href="/home"
                            className="px-6 py-3 rounded-2xl bg-[#DF7956] hover:bg-[#c96645] text-white font-outfit font-bold text-sm transition-colors"
                        >
                            Kembali ke Beranda Siswa
                        </Link>
                        <button
                            type="button"
                            onClick={handleLogout}
                            className="px-6 py-3 rounded-2xl bg-white border border-[#DF7956]/30 hover:bg-[#FFF5F2] text-[#5C3A21] font-outfit font-semibold text-sm cursor-pointer transition-colors"
                        >
                            Keluar Akun
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // Unauthenticated or schema_missing setup screen (unless user activated Demo Preview)
    if (!isDemoMode && (loadState === 'unauthenticated' || loadState === 'schema_missing')) {
        return (
            <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 font-sans text-[#5C3A21]">
                <div className="w-full max-w-2xl bg-white/90 backdrop-blur-sm border-2 border-[#DF7956]/35 rounded-3xl p-6 sm:p-8 shadow-2xl">
                    <div className="flex items-start justify-between gap-4 mb-5">
                        <div className="flex items-center space-x-3">
                            <div className="w-12 h-12 rounded-2xl bg-[#DF7956]/15 text-[#DF7956] flex items-center justify-center shrink-0">
                                <Users className="w-6 h-6" />
                            </div>
                            <div>
                                <h1 className="font-arbutus text-2xl sm:text-3xl">Dashboard Pengajar Hiiro</h1>
                                <p className="font-outfit text-xs sm:text-sm text-[#5C3A21]/70">
                                    Rekap progres siswa, kelulusan ujian, dan ekspor CSV / PDF
                                </p>
                            </div>
                        </div>
                        <Link
                            href="/"
                            className="text-xs font-outfit font-semibold text-[#DF7956] hover:underline shrink-0"
                        >
                            ← Halaman Utama
                        </Link>
                    </div>

                    {loadState === 'unauthenticated' ? (
                        <div className="bg-[#FFF5F2] border border-[#DF7956]/25 rounded-2xl p-5 mb-5 font-outfit">
                            <p className="text-sm text-[#5C3A21]/90 leading-relaxed mb-4">
                                Silakan masuk menggunakan akun Google pengajar untuk melihat progres belajar seluruh siswa yang terhubung ke database lembaga.
                            </p>
                            <div className="flex flex-wrap items-center gap-3">
                                <button
                                    type="button"
                                    onClick={handleTeacherLogin}
                                    className="inline-flex items-center space-x-2.5 bg-white hover:bg-[#FFFDFC] text-[#5C3A21] border-2 border-[#DF7956]/40 hover:border-[#DF7956] px-5 py-3 rounded-2xl shadow-sm font-semibold text-sm cursor-pointer transition-all"
                                >
                                    <span>Masuk dengan Google (Pengajar)</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsDemoMode(true)}
                                    className="inline-flex items-center space-x-2 bg-[#DF7956] hover:bg-[#c96645] text-white px-5 py-3 rounded-2xl shadow-sm font-semibold text-sm cursor-pointer transition-all"
                                >
                                    <Sparkles className="w-4 h-4" />
                                    <span>Buka Pratinjau Demo Kelas</span>
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4 font-outfit">
                            <div className="bg-amber-50 border border-amber-300/70 rounded-2xl p-4 text-xs sm:text-sm text-amber-950">
                                <p className="font-bold mb-1">Migrasi Tabel `profiles` Supabase Belum Dijalankan</p>
                                <p className="opacity-85 leading-relaxed">
                                    Anda masuk sebagai <strong>{profile?.email}</strong>, tetapi skema tabel <code>public.profiles</code> dan policy RLS pengajar belum aktif di Supabase ({errorDetail}).
                                </p>
                            </div>

                            <div className="bg-[#FFF5F2] border border-[#DF7956]/25 rounded-2xl p-4">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-xs font-bold text-[#5C3A21]">
                                        Langkah aktivasi di Supabase SQL Editor (file: <code>supabase/migrations/teacher_profiles.sql</code>)
                                    </span>
                                    <button
                                        type="button"
                                        onClick={handleCopySql}
                                        className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-white border border-[#DF7956]/30 text-xs font-semibold text-[#5C3A21] hover:border-[#DF7956] cursor-pointer"
                                    >
                                        {copiedSql ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                        <span>{copiedSql ? 'Tersalin' : 'Salin Petunjuk'}</span>
                                    </button>
                                </div>
                                <pre className="bg-white/90 border border-[#DF7956]/20 rounded-xl p-3 text-[11px] overflow-x-auto text-[#5C3A21] leading-relaxed">
                                    {SETUP_SQL_SNIPPET}
                                </pre>
                            </div>

                            <div className="flex flex-wrap items-center gap-3 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setIsDemoMode(true)}
                                    className="inline-flex items-center space-x-2 bg-[#DF7956] hover:bg-[#c96645] text-white px-5 py-3 rounded-2xl shadow-sm font-bold text-sm cursor-pointer transition-all"
                                >
                                    <Sparkles className="w-4 h-4" />
                                    <span>Aktifkan Pratinjau Demo Kelas</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={loadDashboard}
                                    className="inline-flex items-center space-x-2 bg-white hover:bg-[#FFF5F2] border border-[#DF7956]/30 text-[#5C3A21] px-4 py-3 rounded-2xl font-semibold text-sm cursor-pointer transition-all"
                                >
                                    <RefreshCw className="w-4 h-4" />
                                    <span>Coba Muat Ulang</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#DF7956] hover:underline ml-auto cursor-pointer"
                                >
                                    <LogOut className="w-3.5 h-3.5" />
                                    <span>Keluar</span>
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-transparent p-4 sm:p-6 md:p-8 font-sans text-[#5C3A21]">
            <StudentDetailModal student={selectedStudent} onClose={() => setSelectedStudent(null)} />

            <div className="max-w-7xl mx-auto">
                {/* Print-only Institutional Report Header */}
                <div className="print-only mb-6 border-b-2 border-slate-300 pb-4">
                    <h1 className="text-2xl font-bold text-slate-900">
                        Laporan Rekap Progres Belajar Aksara Jepang (Kana) — HIIRO
                    </h1>
                    <p className="text-xs text-slate-600 mt-1">
                        Dicetak pada: {new Date().toLocaleString('id-ID')} • Pengajar:{' '}
                        {profile?.full_name || 'Pengajar'} ({profile?.email || 'Simulasi Demo'})
                        {isDemoMode ? ' • [DATA SIMULASI DEMO]' : ''}
                    </p>
                </div>

                {/* Screen Navigation & Header */}
                <header className="no-print flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 animate-header-enter">
                    <div>
                        <div className="flex flex-wrap items-center gap-2.5 mb-1">
                            <h1 className="font-arbutus text-3xl sm:text-4xl text-[#5C3A21]">
                                Dashboard Pengajar
                            </h1>
                            <span className="px-3 py-1 rounded-full text-xs font-outfit font-bold bg-[#7D4E94]/15 text-[#7D4E94]">
                                {isDemoMode ? 'Mode Simulasi Demo' : 'Pengajar Aktif'}
                            </span>
                        </div>
                        <p className="font-outfit text-xs sm:text-sm text-[#5C3A21]/75">
                            先生ダッシュボード •{' '}
                            {profile ? `${profile.full_name} (${profile.email})` : 'Pratinjau Evaluasi Kelas'}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href="/kana"
                            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-full bg-white/80 hover:bg-white border border-[#DF7956]/30 text-xs font-outfit font-semibold text-[#5C3A21] shadow-xs transition-all"
                        >
                            <BookOpen className="w-4 h-4 text-[#DF7956]" />
                            <span>Tabel Kana</span>
                        </Link>
                        <Link
                            href="/home?preview=student"
                            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-full bg-white/80 hover:bg-white border border-[#DF7956]/30 text-xs font-outfit font-semibold text-[#5C3A21] shadow-xs transition-all"
                        >
                            <Eye className="w-4 h-4 text-[#DF7956]" />
                            <span>Mode Siswa</span>
                        </Link>
                        {profile ? (
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-full bg-white/80 hover:bg-white border border-[#DF7956]/30 text-xs font-outfit font-semibold text-[#DF7956] shadow-xs cursor-pointer transition-all"
                            >
                                <LogOut className="w-4 h-4" />
                                <span>Keluar</span>
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setIsDemoMode(false)}
                                className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-full bg-white/80 hover:bg-white border border-[#DF7956]/30 text-xs font-outfit font-semibold text-[#DF7956] shadow-xs cursor-pointer transition-all"
                            >
                                <span>Tutup Demo</span>
                            </button>
                        )}
                    </div>
                </header>

                {/* Demo Banner */}
                {isDemoMode && (
                    <div className="no-print mb-5 bg-amber-50/90 border border-amber-300 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm font-outfit text-amber-950">
                        <div className="flex items-center space-x-2">
                            <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>
                                Menampilkan <strong>6 data siswa simulasi</strong> agar Anda dapat langsung meninjau rekap kelas dan menguji ekspor CSV / Cetak PDF.
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsDemoMode(false)}
                            className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 hover:bg-amber-100 text-xs font-bold cursor-pointer self-start sm:self-auto shrink-0"
                        >
                            Kembali ke Status Live
                        </button>
                    </div>
                )}

                {/* Empty Live Class Helper */}
                {!isDemoMode && loadState === 'ready' && liveStudents.length === 0 && (
                    <div className="no-print mb-5 bg-[#FFF5F2] border border-[#DF7956]/30 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm font-outfit">
                        <span>
                            Belum ada siswa yang tercatat di tabel <code>profiles</code>. Anda dapat mencoba simulasi terlebih dahulu.
                        </span>
                        <button
                            type="button"
                            onClick={() => setIsDemoMode(true)}
                            className="px-3.5 py-1.5 rounded-xl bg-[#DF7956] text-white font-bold text-xs cursor-pointer self-start sm:self-auto shrink-0"
                        >
                            Lihat Simulasi Demo
                        </button>
                    </div>
                )}

                {/* 4 KPI Summary Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 font-outfit">
                    <div className="print-card bg-white/85 backdrop-blur-sm border border-[#DF7956]/25 rounded-3xl p-4 sm:p-5 shadow-sm">
                        <div className="flex items-center justify-between text-[#5C3A21]/65 text-xs mb-1.5">
                            <span>Total Siswa</span>
                            <Users className="w-4 h-4 text-[#DF7956] no-print" />
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-[#5C3A21]">{classStats.totalStudents}</div>
                        <div className="text-[11px] text-[#5C3A21]/65 mt-0.5">Peserta aktif dalam tampilan</div>
                    </div>

                    <div className="print-card bg-white/85 backdrop-blur-sm border border-[#DF7956]/25 rounded-3xl p-4 sm:p-5 shadow-sm">
                        <div className="flex items-center justify-between text-[#5C3A21]/65 text-xs mb-1.5">
                            <span>Rata-rata Progres</span>
                            <BookOpen className="w-4 h-4 text-[#DF7956] no-print" />
                        </div>
                        <div className="text-xl sm:text-2xl font-black text-[#DF7956]">
                            H: {classStats.avgHiragana}% <span className="text-[#5C3A21]/30">·</span> K: {classStats.avgKatakana}%
                        </div>
                        <div className="text-[11px] text-[#5C3A21]/65 mt-0.5">Persentase tahap tuntas</div>
                    </div>

                    <div className="print-card bg-white/85 backdrop-blur-sm border border-[#DF7956]/25 rounded-3xl p-4 sm:p-5 shadow-sm">
                        <div className="flex items-center justify-between text-[#5C3A21]/65 text-xs mb-1.5">
                            <span>Lulus Ujian Shiken/Honshiken</span>
                            <Award className="w-4 h-4 text-[#7D4E94] no-print" />
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-[#7D4E94]">
                            {classStats.shikenOrHonshikenCount}
                            <span className="text-sm font-semibold text-[#5C3A21]/60"> / {classStats.totalStudents}</span>
                        </div>
                        <div className="text-[11px] text-[#5C3A21]/65 mt-0.5">Minimal 1 ujian tuntas</div>
                    </div>

                    <div className="print-card bg-white/85 backdrop-blur-sm border border-[#DF7956]/25 rounded-3xl p-4 sm:p-5 shadow-sm">
                        <div className="flex items-center justify-between text-[#5C3A21]/65 text-xs mb-1.5">
                            <span>Rekor Mugen Terbaik</span>
                            <Trophy className="w-4 h-4 text-amber-600 no-print" />
                        </div>
                        <div className="text-2xl sm:text-3xl font-black text-amber-600">{classStats.topMugenScore}</div>
                        <div className="text-[11px] text-[#5C3A21]/65 mt-0.5 truncate">{classStats.topMugenHolder}</div>
                    </div>
                </div>

                {/* Filter & Export Toolbar */}
                <div className="no-print bg-white/80 backdrop-blur-sm border border-[#DF7956]/25 rounded-3xl p-4 sm:p-5 mb-5 shadow-sm space-y-3 font-outfit">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2.5 flex-1">
                            <div className="relative flex-1 min-w-[200px] max-w-xs">
                                <Search className="w-4 h-4 text-[#5C3A21]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                    placeholder="Cari nama / email / kelas..."
                                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#DF7956]/25 focus:border-[#DF7956] focus:outline-none text-xs sm:text-sm"
                                />
                            </div>

                            <select
                                value={cohortFilter}
                                onChange={e => setCohortFilter(e.target.value)}
                                aria-label="Filter kelas"
                                className="px-3 py-2 rounded-xl bg-white border border-[#DF7956]/25 text-xs sm:text-sm font-medium focus:border-[#DF7956] focus:outline-none cursor-pointer"
                            >
                                <option value="all">Semua Kelas</option>
                                {cohorts.map(c => (
                                    <option key={c} value={c}>
                                        {c}
                                    </option>
                                ))}
                            </select>

                            <select
                                value={statusFilter}
                                onChange={e => setStatusFilter(e.target.value as StatusFilter)}
                                aria-label="Filter status kelulusan"
                                className="px-3 py-2 rounded-xl bg-white border border-[#DF7956]/25 text-xs sm:text-sm font-medium focus:border-[#DF7956] focus:outline-none cursor-pointer"
                            >
                                <option value="all">Semua Status</option>
                                <option value="honshiken">Lulus Honshiken</option>
                                <option value="shiken">Tuntas Shiken</option>
                                <option value="learning">Sedang Belajar</option>
                                <option value="not_started">Belum Mulai</option>
                            </select>

                            <select
                                value={sortBy}
                                onChange={e => setSortBy(e.target.value as SortOption)}
                                aria-label="Urutkan siswa"
                                className="px-3 py-2 rounded-xl bg-white border border-[#DF7956]/25 text-xs sm:text-sm font-medium focus:border-[#DF7956] focus:outline-none cursor-pointer"
                            >
                                <option value="progress">Urut: Progres Tertinggi</option>
                                <option value="stars">Urut: Total Bintang</option>
                                <option value="petals">Urut: Kelopak Tertinggi</option>
                                <option value="mugen">Urut: Skor Mugen</option>
                                <option value="name">Urut: Nama A–Z</option>
                            </select>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {!isDemoMode && (
                                <button
                                    type="button"
                                    onClick={loadDashboard}
                                    className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#FFF5F2] border border-[#DF7956]/30 text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
                                >
                                    <RefreshCw className="w-4 h-4 text-[#DF7956]" />
                                    <span>Muat Ulang</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handleExportCsv}
                                disabled={filteredStudents.length === 0}
                                className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-[#DF7956] hover:bg-[#c96645] text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition-colors disabled:opacity-50"
                            >
                                <Download className="w-4 h-4" />
                                <span>Unduh CSV</span>
                            </button>
                            <button
                                type="button"
                                onClick={handlePrintPdf}
                                disabled={filteredStudents.length === 0}
                                className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-[#5C3A21] hover:bg-[#472c18] text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition-colors disabled:opacity-50"
                            >
                                <Printer className="w-4 h-4" />
                                <span>Cetak / PDF</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Student Table */}
                <div className="print-card bg-white/90 backdrop-blur-sm border border-[#DF7956]/25 rounded-3xl shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse font-outfit text-xs sm:text-sm">
                            <thead>
                                <tr className="bg-[#FFF5F2] border-b border-[#DF7956]/20 text-[#5C3A21]/80 text-[11px] sm:text-xs uppercase tracking-wider">
                                    <th className="py-3.5 px-4 font-bold">Siswa</th>
                                    <th className="py-3.5 px-3 font-bold">Hiragana</th>
                                    <th className="py-3.5 px-3 font-bold">Katakana</th>
                                    <th className="py-3.5 px-3 font-bold text-center">Bintang</th>
                                    <th className="py-3.5 px-3 font-bold text-center">Kelopak</th>
                                    <th className="py-3.5 px-3 font-bold text-center">Shiken</th>
                                    <th className="py-3.5 px-3 font-bold text-center">Honshiken</th>
                                    <th className="py-3.5 px-3 font-bold text-center">Mugen</th>
                                    <th className="py-3.5 px-3 font-bold no-print"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#DF7956]/15">
                                {filteredStudents.length === 0 ? (
                                    <tr>
                                        <td colSpan={9} className="py-10 text-center text-[#5C3A21]/60">
                                            Tidak ada data siswa yang cocok dengan filter saat ini.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredStudents.map(student => {
                                        const h = student.summary.hiragana;
                                        const k = student.summary.katakana;
                                        return (
                                            <tr
                                                key={student.id}
                                                onClick={() => setSelectedStudent(student)}
                                                className="hover:bg-[#FFF5F2]/75 transition-colors cursor-pointer"
                                            >
                                                <td className="py-3.5 px-4">
                                                    <div className="font-bold text-[#5C3A21]">{student.fullName}</div>
                                                    <div className="text-[11px] text-[#5C3A21]/60">
                                                        {student.email} • <span className="font-semibold">{student.cohort || 'Reguler'}</span>
                                                    </div>
                                                </td>

                                                <td className="py-3.5 px-3 min-w-[120px]">
                                                    <div className="flex items-center justify-between text-xs mb-1">
                                                        <span className="font-bold text-[#DF7956]">{h.percentStages}%</span>
                                                        <span className="text-[11px] text-[#5C3A21]/60">
                                                            {h.completedStages}/{h.totalStages}
                                                        </span>
                                                    </div>
                                                    <div className="w-full h-1.5 rounded-full bg-[#DF7956]/15 overflow-hidden">
                                                        <div
                                                            className="h-full rounded-full bg-[#DF7956]"
                                                            style={{ width: `${h.percentStages}%` }}
                                                        />
                                                    </div>
                                                </td>

                                                <td className="py-3.5 px-3 min-w-[120px]">
                                                    <div className="flex items-center justify-between text-xs mb-1">
                                                        <span className="font-bold text-[#C15A3D]">{k.percentStages}%</span>
                                                        <span className="text-[11px] text-[#5C3A21]/60">
                                                            {k.completedStages}/{k.totalStages}
                                                        </span>
                                                    </div>
                                                    <div className="w-full h-1.5 rounded-full bg-[#C15A3D]/15 overflow-hidden">
                                                        <div
                                                            className="h-full rounded-full bg-[#C15A3D]"
                                                            style={{ width: `${k.percentStages}%` }}
                                                        />
                                                    </div>
                                                </td>

                                                <td className="py-3.5 px-3 text-center font-bold text-[#D97706] whitespace-nowrap">
                                                    ★ {student.summary.overallStars}
                                                </td>

                                                <td className="py-3.5 px-3 text-center font-bold text-[#DF7956] whitespace-nowrap">
                                                    🌸 {student.summary.overallHighestPetals}
                                                </td>

                                                <td className="py-3.5 px-3 text-center text-xs whitespace-nowrap">
                                                    <span className="inline-block px-2 py-0.5 rounded-lg bg-[#FFF3F0] border border-[#DF7956]/20 font-semibold">
                                                        H {h.shikenPassed}/{h.shikenTotal} · K {k.shikenPassed}/{k.shikenTotal}
                                                    </span>
                                                </td>

                                                <td className="py-3.5 px-3 text-center text-xs whitespace-nowrap">
                                                    {h.honshikenPassed || k.honshikenPassed ? (
                                                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                                                            {h.honshikenPassed && k.honshikenPassed
                                                                ? 'Lulus H & K'
                                                                : h.honshikenPassed
                                                                    ? 'Lulus H'
                                                                    : 'Lulus K'}
                                                        </span>
                                                    ) : (
                                                        <span className="text-[#5C3A21]/50">Belum</span>
                                                    )}
                                                </td>

                                                <td className="py-3.5 px-3 text-center font-bold text-[#7D4E94] whitespace-nowrap">
                                                    {student.summary.mugenBestOverall > 0 ? student.summary.mugenBestOverall : '—'}
                                                </td>

                                                <td className="py-3.5 px-3 text-right no-print">
                                                    <ChevronRight className="w-4 h-4 text-[#5C3A21]/40 inline" />
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TeacherDashboardPage;
