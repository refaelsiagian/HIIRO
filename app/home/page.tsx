"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { BookOpen, HelpCircle, Users } from 'lucide-react';
import { createClient } from '../../lib/supabase/client';
import { ensureUserProfile } from '../../lib/supabase/profiles';
import {
    checkAccountSyncStatus,
    loadCloudProgressIntoStore,
    transferLocalProgressToCloud,
    startAnewFresh,
    restoreGuestData,
    ensureGuestProgressBackedUp,
    markAuthenticatedMode,
} from '../../lib/supabase/syncProgress';
import { SyncConfirmModal } from '../components/SyncConfirmModal';
import { GuideModal } from '../components/GuideModal';
import { useGameStore } from '../store/useGameStore';
import { computeCategoryMetrics } from '../utils/curriculumStats';
import type { User } from '@supabase/supabase-js';

const HomeContent: React.FC = () => {
    const router = useRouter();
    const searchParams = useSearchParams();
    const isStudentPreview = searchParams.get('preview') === 'student';

    const supabase = useMemo(() => createClient(), []);
    const [user, setUser] = useState<User | null>(null);
    const [isTeacher, setIsTeacher] = useState(false);
    const [loading, setLoading] = useState(true);
    const [showSyncModal, setShowSyncModal] = useState(false);
    const [showGuide, setShowGuide] = useState(false);

    const progress = useGameStore(state => state.progress);
    const petals = useGameStore(state => state.petals);
    const highestPetals = useGameStore(state => state.highestPetals);

    const handleAuthenticatedUser = useCallback(
        async (authUser: User): Promise<boolean> => {
            const { profile } = await ensureUserProfile(supabase, authUser);
            const teacherRole = profile.role === 'teacher';
            setIsTeacher(teacherRole);

            if (teacherRole && !isStudentPreview) {
                router.replace('/teacher');
                return true;
            }

            if (!teacherRole) {
                const status = await checkAccountSyncStatus();
                if (status === 'existing') {
                    await loadCloudProgressIntoStore();
                } else if (status === 'new_with_local_data') {
                    setShowSyncModal(true);
                } else {
                    markAuthenticatedMode(authUser.id);
                    useGameStore.getState().resetProgress();
                }
            }

            return false;
        },
        [supabase, isStudentPreview, router]
    );

    useEffect(() => {
        let active = true;

        const initAuth = async () => {
            const {
                data: { user: initialUser },
            } = await supabase.auth.getUser();
            if (!active) return;

            setUser(initialUser);
            if (initialUser) {
                const redirected = await handleAuthenticatedUser(initialUser);
                if (!active || redirected) return;
            } else {
                setIsTeacher(false);
                restoreGuestData();
            }
            setLoading(false);
        };

        initAuth();

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange(async (event, session) => {
            if (event === 'INITIAL_SESSION' || !active) return;

            const currentUser = session?.user ?? null;
            setUser(currentUser);
            if (currentUser) {
                const redirected = await handleAuthenticatedUser(currentUser);
                if (!active || redirected) return;
            } else {
                setIsTeacher(false);
                restoreGuestData();
            }
            setLoading(false);
        });

        return () => {
            active = false;
            subscription.unsubscribe();
        };
    }, [supabase, handleAuthenticatedUser]);

    const handleLogin = async () => {
        ensureGuestProgressBackedUp();
        await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: `${window.location.origin}/auth/callback?next=/home`,
            },
        });
    };

    const handleLogout = async () => {
        await supabase.auth.signOut();
        restoreGuestData();
        setUser(null);
        setIsTeacher(false);
        router.replace('/');
    };

    const handleModalSync = async () => {
        await transferLocalProgressToCloud();
        setShowSyncModal(false);
    };

    const handleModalStartAnew = async () => {
        await startAnewFresh();
        setShowSyncModal(false);
    };

    const hiraganaStats = useMemo(
        () => computeCategoryMetrics('hiragana', progress, petals, highestPetals),
        [progress, petals, highestPetals]
    );
    const katakanaStats = useMemo(
        () => computeCategoryMetrics('katakana', progress, petals, highestPetals),
        [progress, petals, highestPetals]
    );

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center font-outfit text-[#5C3A21]/50 text-base">
                Memuat Hiiro...
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-transparent p-4 sm:p-6 font-sans text-slate-800 flex flex-col overflow-y-auto sm:overflow-hidden relative">
            <SyncConfirmModal
                isOpen={showSyncModal}
                onSync={handleModalSync}
                onStartAnew={handleModalStartAnew}
            />
            <GuideModal isOpen={showGuide} onClose={() => setShowGuide(false)} />

            <div className="flex-1 flex flex-col justify-between max-w-4xl w-full mx-auto animate-fadein">
                {/* TOP BAR: TOOLS ON LEFT, USER PROFILE ON RIGHT */}
                <div className="w-full flex flex-wrap justify-between items-center gap-2 pt-2 sm:pt-4 px-1 sm:px-2 z-20 animate-header-enter">
                    {/* LEARNING TOOLS: KANA CHART & PANDUAN */}
                    <div className="flex items-center space-x-2">
                        <Link
                            href="/kana"
                            prefetch={true}
                            className="inline-flex items-center space-x-1.5 bg-white/75 hover:bg-white backdrop-blur-sm border border-[#DF7956]/30 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-full shadow-sm text-xs sm:text-sm font-medium font-outfit text-[#5C3A21] hover:text-[#DF7956] transition-all"
                        >
                            <BookOpen className="w-4 h-4 text-[#DF7956]" />
                            <span>Tabel Kana</span>
                        </Link>
                        <button
                            type="button"
                            onClick={() => setShowGuide(true)}
                            aria-label="Panduan belajar"
                            className="inline-flex items-center space-x-1.5 bg-white/75 hover:bg-white backdrop-blur-sm border border-[#DF7956]/30 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-full shadow-sm text-xs sm:text-sm font-medium font-outfit text-[#5C3A21] hover:text-[#DF7956] transition-all cursor-pointer"
                        >
                            <HelpCircle className="w-4 h-4 text-[#DF7956]" />
                            <span>Panduan</span>
                        </button>
                        {isTeacher && (
                            <Link
                                href="/teacher"
                                className="inline-flex items-center space-x-1.5 bg-[#7D4E94] hover:bg-[#6a4180] text-white px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-full shadow-sm text-xs sm:text-sm font-semibold font-outfit transition-all"
                            >
                                <Users className="w-3.5 h-3.5" />
                                <span>Dashboard Pengajar</span>
                            </Link>
                        )}
                    </div>

                    {/* PROFILE BADGE */}
                    {user ? (
                        <div className="flex items-center space-x-2 sm:space-x-3 bg-white/70 backdrop-blur-sm border border-[#DF7956]/30 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full shadow-sm max-w-[85vw] sm:max-w-none">
                            <span className="text-xs sm:text-sm font-medium font-outfit text-[#5C3A21] truncate max-w-[120px] sm:max-w-none">
                                {user.user_metadata?.full_name || user.email?.split('@')[0] || 'User'}
                            </span>
                            <span className="text-[#5C3A21]/30">|</span>
                            <button
                                onClick={handleLogout}
                                className="text-[11px] sm:text-xs font-semibold text-[#DF7956] hover:text-[#C15A3D] transition-colors font-outfit uppercase tracking-wider cursor-pointer"
                            >
                                Keluar
                            </button>
                        </div>
                    ) : (
                        <div className="flex items-center space-x-2 sm:space-x-2.5 bg-white/70 backdrop-blur-sm border border-[#DF7956]/30 px-3 sm:px-3.5 py-1.5 rounded-full shadow-sm max-w-[85vw] sm:max-w-none">
                            <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider px-2 py-0.5 bg-[#DF7956]/15 text-[#DF7956] rounded-full font-outfit shrink-0">
                                Tamu
                            </span>
                            <button
                                onClick={handleLogin}
                                className="text-xs font-medium text-[#5C3A21] hover:text-[#DF7956] transition-colors font-outfit cursor-pointer flex items-center space-x-1 whitespace-nowrap"
                            >
                                <span>Hubungkan Akun</span>
                            </button>
                            <span className="text-[#5C3A21]/30">|</span>
                            <button
                                onClick={() => router.push('/')}
                                className="text-xs font-semibold text-[#DF7956]/70 hover:text-[#DF7956] transition-colors font-outfit cursor-pointer"
                                title="Kembali ke halaman utama"
                            >
                                Keluar
                            </button>
                        </div>
                    )}
                </div>

                {/* MAIN CONTENT / CONCEPT B INTEGRATED PROGRESS CARDS */}
                <main className="w-full flex flex-col items-center sm:items-stretch sm:flex-row justify-center space-y-6 sm:space-y-0 sm:space-x-10 lg:space-x-12 my-auto py-4">
                    {/* ================= HIRAGANA CARD ================= */}
                    <Link
                        href="/select/hiragana"
                        prefetch={true}
                        style={{ animationDelay: '0ms' }}
                        className="w-full max-w-[340px] aspect-square sm:aspect-auto sm:max-w-md sm:flex-1 bg-[#DF7956] text-[#FFEFE8] p-5 sm:p-10 rounded-[2rem] sm:rounded-[2.5rem] shadow-2xl hover:scale-105 transition-all duration-300 group flex flex-col justify-between relative overflow-hidden active:scale-95 sm:min-h-[580px] animate-card-deal"
                    >
                        <div className="flex flex-col items-center">
                            <span className="text-5xl sm:text-9xl font-black mb-1 sm:mb-3 group-hover:scale-110 transition-transform duration-300 font-serif select-none leading-none">
                                あ
                            </span>
                            <h2 className="text-2xl sm:text-4xl tracking-tight font-arbutus select-none">
                                Hiragana
                            </h2>
                            <p className="mt-0.5 sm:mt-1.5 font-medium opacity-85 font-outfit text-xs sm:text-base select-none">
                                Huruf Jepang dasar
                            </p>
                        </div>

                        {/* HIERARCHICAL PROGRESS BLOCK */}
                        <div className="w-full mt-2 sm:mt-7 pt-1 sm:pt-5 flex flex-col">
                            {/* PRIMARY HIGHLIGHT: TAHAP SELESAI */}
                            <div className="flex flex-col">
                                <span className="text-xs sm:text-base font-medium opacity-90 font-outfit">
                                    Tahap Selesai
                                </span>
                                <span className="text-2xl sm:text-5xl font-black font-outfit tracking-tight my-0.5 sm:my-1">
                                    {hiraganaStats.percentStages}%
                                </span>
                                <div className="w-full bg-black/20 h-2 sm:h-3 rounded-full overflow-hidden shadow-inner mt-0.5 sm:mt-1">
                                    <div
                                        className="bg-white h-full rounded-full transition-all duration-500 shadow-sm"
                                        style={{ width: `${hiraganaStats.percentStages}%` }}
                                    />
                                </div>
                                <div className="text-right text-[10px] sm:text-sm font-semibold font-outfit opacity-80 mt-1 sm:mt-1.5">
                                    {hiraganaStats.completedStages} / {hiraganaStats.totalStages} Tahap
                                </div>
                            </div>

                            {/* SECONDARY HIERARCHY: BINTANG & KELOPAK (2 COLUMNS) */}
                            <div className="mt-2.5 sm:mt-8 grid grid-cols-2 gap-2 sm:gap-4 pb-1 sm:pb-6">
                                {/* Bintang */}
                                <div className="flex flex-col">
                                    <span className="text-[11px] sm:text-sm font-medium opacity-85 font-outfit flex items-center space-x-1">
                                        <span className="text-[#FFD166] text-xs sm:text-sm leading-none">★</span>
                                        <span>Bintang</span>
                                    </span>
                                    <span className="text-lg sm:text-3xl font-extrabold font-outfit my-0.5">
                                        {hiraganaStats.percentStars}%
                                    </span>
                                    <span className="text-[10px] sm:text-xs font-medium font-outfit opacity-75">
                                        {hiraganaStats.totalStars} / {hiraganaStats.maxStars}
                                    </span>
                                </div>

                                {/* Kelopak */}
                                <div className="flex flex-col">
                                    <span className="text-[11px] sm:text-sm font-medium opacity-85 font-outfit flex items-center space-x-1">
                                        <span className="text-xs sm:text-sm leading-none">🌸</span>
                                        <span>Kelopak</span>
                                    </span>
                                    <span className="text-lg sm:text-3xl font-extrabold font-outfit my-0.5">
                                        {hiraganaStats.percentPetals}%
                                    </span>
                                    <span className="text-[10px] sm:text-xs font-medium font-outfit opacity-75">
                                        {hiraganaStats.totalHighestPetals} / {hiraganaStats.maxPetals}
                                    </span>
                                </div>
                            </div>

                            <div className="text-[10px] sm:text-sm font-outfit opacity-75 text-center truncate mt-1 sm:mt-3 pt-0.5 sm:pt-2">
                                {hiraganaStats.activeGroupName ? (
                                    <>
                                        Terakhir: <span className="font-semibold">{hiraganaStats.activeGroupName}</span>
                                    </>
                                ) : (
                                    <span className="font-semibold">Siap Dimulai!</span>
                                )}
                            </div>
                        </div>
                    </Link>

                    {/* ================= KATAKANA CARD ================= */}
                    <Link
                        href="/select/katakana"
                        prefetch={true}
                        style={{ animationDelay: '140ms' }}
                        className="w-full max-w-[340px] aspect-square sm:aspect-auto sm:max-w-md sm:flex-1 bg-gradient-to-br from-[#F07B55] to-[#FFE8E0] text-[#6F3E28] p-5 sm:p-10 rounded-[2rem] sm:rounded-[2.5rem] shadow-2xl hover:scale-105 transition-all duration-300 group flex flex-col justify-between relative overflow-hidden active:scale-95 sm:min-h-[580px] animate-card-deal"
                    >
                        <div className="flex flex-col items-center">
                            <span className="text-5xl sm:text-9xl font-black mb-1 sm:mb-3 group-hover:scale-110 transition-transform duration-300 font-serif select-none leading-none">
                                ア
                            </span>
                            <h2 className="text-2xl sm:text-4xl tracking-tight font-arbutus select-none">
                                Katakana
                            </h2>
                            <p className="mt-0.5 sm:mt-1.5 font-medium opacity-85 font-outfit text-xs sm:text-base select-none">
                                Untuk kata serapan asing
                            </p>
                        </div>

                        {/* HIERARCHICAL PROGRESS BLOCK */}
                        <div className="w-full mt-2 sm:mt-7 pt-1 sm:pt-5 flex flex-col">
                            {/* PRIMARY HIGHLIGHT: TAHAP SELESAI */}
                            <div className="flex flex-col">
                                <span className="text-xs sm:text-base font-medium opacity-90 font-outfit text-[#6F3E28]">
                                    Tahap Selesai
                                </span>
                                <span className="text-2xl sm:text-5xl font-black font-outfit tracking-tight my-0.5 sm:my-1 text-[#6F3E28]">
                                    {katakanaStats.percentStages}%
                                </span>
                                <div className="w-full bg-[#6F3E28]/15 h-2 sm:h-3 rounded-full overflow-hidden shadow-inner mt-0.5 sm:mt-1">
                                    <div
                                        className="bg-[#DF7956] h-full rounded-full transition-all duration-500 shadow-sm"
                                        style={{ width: `${katakanaStats.percentStages}%` }}
                                    />
                                </div>
                                <div className="text-right text-[10px] sm:text-sm font-semibold font-outfit opacity-80 mt-1 sm:mt-1.5 text-[#6F3E28]">
                                    {katakanaStats.completedStages} / {katakanaStats.totalStages} Tahap
                                </div>
                            </div>

                            {/* SECONDARY HIERARCHY: BINTANG & KELOPAK (2 COLUMNS) */}
                            <div className="mt-2.5 sm:mt-8 grid grid-cols-2 gap-2 sm:gap-4 pb-1 sm:pb-6 text-[#6F3E28]">
                                {/* Bintang */}
                                <div className="flex flex-col">
                                    <span className="text-[11px] sm:text-sm font-medium opacity-85 font-outfit flex items-center space-x-1">
                                        <span className="text-[#D97706] text-xs sm:text-sm leading-none">★</span>
                                        <span>Bintang</span>
                                    </span>
                                    <span className="text-lg sm:text-3xl font-extrabold font-outfit my-0.5">
                                        {katakanaStats.percentStars}%
                                    </span>
                                    <span className="text-[10px] sm:text-xs font-medium font-outfit opacity-75">
                                        {katakanaStats.totalStars} / {katakanaStats.maxStars}
                                    </span>
                                </div>

                                {/* Kelopak */}
                                <div className="flex flex-col">
                                    <span className="text-[11px] sm:text-sm font-medium opacity-85 font-outfit flex items-center space-x-1">
                                        <span className="text-xs sm:text-sm leading-none">🌸</span>
                                        <span>Kelopak</span>
                                    </span>
                                    <span className="text-lg sm:text-3xl font-extrabold font-outfit my-0.5">
                                        {katakanaStats.percentPetals}%
                                    </span>
                                    <span className="text-[10px] sm:text-xs font-medium font-outfit opacity-75">
                                        {katakanaStats.totalHighestPetals} / {katakanaStats.maxPetals}
                                    </span>
                                </div>
                            </div>

                            <div className="text-[10px] sm:text-sm font-outfit opacity-75 text-center truncate mt-1 sm:mt-3 pt-0.5 sm:pt-2">
                                {katakanaStats.activeGroupName ? (
                                    <>
                                        Terakhir: <span className="font-semibold">{katakanaStats.activeGroupName}</span>
                                    </>
                                ) : (
                                    <span className="font-semibold">Siap Dimulai!</span>
                                )}
                            </div>
                        </div>
                    </Link>
                </main>

                <footer className="text-center py-8 text-[#5C3A21]/50 text-xs font-bold tracking-widest uppercase font-outfit select-none">
                    © 2026 Hiiro Studio
                </footer>
            </div>
        </div>
    );
};

const HomePage: React.FC = () => {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen flex items-center justify-center font-outfit text-[#5C3A21]/50 text-base">
                    Memuat Hiiro...
                </div>
            }
        >
            <HomeContent />
        </Suspense>
    );
};

export default HomePage;
