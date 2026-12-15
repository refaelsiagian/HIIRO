"use client";

import React, { useMemo, useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Star, BookOpen } from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';
import typesDataRaw from '../../data/types.json';
import { SECTIONS_CONFIG } from '../../data/levels/index';
import { resolveSection } from '../../utils/levelResolver';

const SectionSelection: React.FC = () => {
    const params = useParams();
    const category = params.category as 'hiragana' | 'katakana';
    const { getGroupStars } = useGameStore();
    const [isMounted, setIsMounted] = useState(false);

    useEffect(() => {
        setIsMounted(true);
    }, []);

    const catTypes = useMemo(() => {
        const types = (typesDataRaw as any[]).filter(t => t.category === category);
        return [
            ...types,
            {
                id: 'daishiken',
                display_name: 'Daishiken',
                subtitle_hiragana: 'だいしけん',
                subtitle_katakana: 'ダイシケン',
                subtitle_kanji: '大試験',
            }
        ];
    }, [category]);

    if (!catTypes || catTypes.length === 0) {
        return <div className="min-h-screen flex items-center justify-center font-bold text-slate-400">Kategori tidak ditemukan...</div>;
    }

    return (
        <div className="min-h-screen p-4 sm:p-6 flex flex-col overflow-x-hidden">
            {/* HEADER NAVIGASI */}
            <div className="absolute top-4 left-4 right-4 sm:top-6 sm:left-6 sm:right-6 z-10 flex items-center justify-between animate-fadein pointer-events-none">
                <Link
                    href="/home"
                    prefetch={true}
                    className="p-2 sm:p-3 text-[#5C3A21] hover:text-[#DF7956] transition-colors inline-block pointer-events-auto"
                >
                    <ArrowLeft className="w-8 h-8 sm:w-10 sm:h-10" strokeWidth={2} />
                </Link>
                <Link
                    href={`/kana?tab=${category}`}
                    prefetch={true}
                    className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-full bg-white/80 hover:bg-white border border-[#DF7956]/30 text-[#5C3A21] hover:text-[#DF7956] font-outfit text-xs sm:text-sm font-semibold shadow-sm transition-all pointer-events-auto"
                >
                    <BookOpen className="w-4 h-4" />
                    <span>Tabel Kana</span>
                </Link>
            </div>

            {/* HEADER */}
            <header className="text-center mt-8 mb-6 sm:mt-12 sm:mb-16 animate-header-enter">
                <h1 className="text-4xl sm:text-6xl text-[#5C3A21] tracking-tight capitalize font-akaya">
                    {category}
                </h1>
                <p className="text-[#5C3A21]/70 mt-1 sm:mt-2 text-2xl sm:text-3xl font-serif">
                    {category === 'hiragana' ? 'ひらがな' : 'カタカナ'}
                </p>
            </header>

            {/* HORIZONTAL CAROUSEL */}
            <main className="flex-1 w-full flex items-center overflow-x-auto pb-8 sm:pb-12 snap-x snap-mandatory hide-scrollbar">
                <div className="flex space-x-6 sm:space-x-[64px] px-6 sm:px-12 md:px-32 w-max mx-auto h-[460px] sm:h-[520px] items-center">
                    {catTypes.map((typeData, index) => {
                        const sectionKey = typeData.id;
                        const displaySub = category === 'katakana' ? typeData.subtitle_katakana : typeData.subtitle_hiragana;

                        const sectionDef = SECTIONS_CONFIG[sectionKey];
                        const resolvedSection = sectionDef ? resolveSection(sectionDef, category) : null;

                        let earned = 0;
                        let total = 0;
                        let totalHuruf = 0;

                        if (resolvedSection) {
                            resolvedSection.groups.forEach(group => {
                                earned += getGroupStars(category, sectionKey, group.id);
                                total += group.gameModes.length * 3;
                                if (group.tier === 'regular') {
                                    totalHuruf += group.chars.length;
                                }
                            });
                            if (sectionKey === 'gojuon') {
                                totalHuruf += 1; // Includes 'n' introduced in Shiken
                            }
                        }

                        const stars = { earned, total };
                        const isDaishiken = sectionKey === 'daishiken';

                        // COLOR LOGIC based on layout desc.txt
                        let cardStyle = "";
                        let fontColor = "";
                        let starColor = "";
                        let kanjiOpacity = "";

                        if (category === 'katakana') {
                            kanjiOpacity = "opacity-40";
                            if (isDaishiken) {
                                cardStyle = "bg-gradient-to-br from-[#753391] to-[#F5E0FF]";
                                fontColor = "text-[#4F286F]";
                                starColor = "fill-[#4F286F] text-[#4F286F]";
                            } else {
                                cardStyle = "bg-gradient-to-br from-[#F07B55] to-[#FFE8E0]";
                                fontColor = "text-[#6F3E28]";
                                starColor = "fill-[#CC6E34] text-[#CC6E34]";
                            }
                        } else {
                            // Hiragana
                            kanjiOpacity = "opacity-80";
                            if (isDaishiken) {
                                cardStyle = "bg-[#7D4E94]";
                                fontColor = "text-[#FCEEFF]";
                                starColor = "fill-[#FCEEFF] text-[#FCEEFF]";
                            } else {
                                cardStyle = "bg-[#DF7956]";
                                fontColor = "text-[#FFEFE8]";
                                starColor = "fill-[#FFEFE8] text-[#FFEFE8]";
                            }
                        }

                        return (
                            <Link
                                key={sectionKey}
                                href={`/select/${category}/${sectionKey}`}
                                prefetch={true}
                                style={{ animationDelay: `${index * 85}ms` }}
                                className={`h-[460px] sm:h-[520px] aspect-[358/520] shrink-0 snap-center ${cardStyle} shadow-2xl p-6 sm:p-8 flex flex-col justify-between ${fontColor} hover:scale-105 active:scale-95 transition-all duration-300 relative overflow-hidden text-left animate-card-deal`}
                            >
                                <div
                                    className={`absolute top-[28px] left-[22px] sm:top-[36px] sm:left-[30px] ${kanjiOpacity} text-[36px] sm:text-[48px] font-serif leading-[46px] sm:leading-[60px] font-normal tracking-[8px] sm:tracking-[12px]`}
                                    style={{ writingMode: 'vertical-rl' }}
                                >
                                    {typeData.subtitle_kanji.replace(/\s/g, '').substring(0, 6)}
                                </div>

                                <div className="absolute top-[40px] right-[22px] sm:top-[56px] sm:right-[28px] flex flex-col items-end z-10 text-right">
                                    <h2 className="text-[28px] sm:text-[36px] font-arbutus font-normal whitespace-pre-line leading-[1.2] mb-1.5 sm:mb-2">
                                        {typeData.display_name}
                                    </h2>
                                    <p className="text-lg sm:text-[20px] font-serif font-normal opacity-80 mb-2 sm:mb-3 whitespace-pre-line">
                                        {displaySub}
                                    </p>
                                    <div className="flex items-center justify-end text-sm sm:text-[16px] font-outfit font-normal opacity-90">
                                        <Star className={`w-[18px] h-[18px] sm:w-[20px] sm:h-[20px] mr-1.5 sm:mr-2 ${starColor}`} />
                                        <span>{stars.earned}/{stars.total}</span>
                                    </div>
                                </div>

                                <div className={`absolute bottom-[28px] right-[24px] sm:bottom-[42px] sm:right-[42px] z-10 text-right ${fontColor}`}>
                                    {isDaishiken ? (
                                        <p className="text-sm sm:text-[16px] font-outfit font-normal">Ujian akhir</p>
                                    ) : (
                                        <p className="text-sm sm:text-[16px] font-outfit font-normal">{totalHuruf} huruf</p>
                                    )}
                                </div>
                            </Link>
                        );
                    })}
                </div>
            </main>
        </div>
    );
};

export default SectionSelection;
