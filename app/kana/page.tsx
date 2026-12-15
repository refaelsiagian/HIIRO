"use client";

import React, { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, BookOpen, HelpCircle, Search, AlertTriangle, X, Type } from 'lucide-react';
import charsDataRaw from '../data/chars.json';
import { GuideModal } from '../components/GuideModal';

type KanaCategory = 'hiragana' | 'katakana';
type SectionFilter = 'all' | 'gojuon' | 'dakuon' | 'yoon' | 'gairaion';

interface CharRecord {
    char: string;
    category: KanaCategory;
    romaji: string;
    consonant: string;
    vowel: string;
    confusable_with: string[];
    group: string;
}

interface GridRowDef {
    id: string;
    label: string;
    section: Exclude<SectionFilter, 'all'>;
    cells: Array<string | null>;
}

const charsData = charsDataRaw as CharRecord[];

const HIRAGANA_GOJUON_ROWS: GridRowDef[] = [
    { id: 'a-gyo', label: 'A', section: 'gojuon', cells: ['あ', 'い', 'う', 'え', 'お'] },
    { id: 'k-gyo', label: 'K', section: 'gojuon', cells: ['か', 'き', 'く', 'け', 'こ'] },
    { id: 's-gyo', label: 'S', section: 'gojuon', cells: ['さ', 'し', 'す', 'せ', 'そ'] },
    { id: 't-gyo', label: 'T', section: 'gojuon', cells: ['た', 'ち', 'つ', 'て', 'と'] },
    { id: 'n-gyo', label: 'N', section: 'gojuon', cells: ['な', 'に', 'ぬ', 'ね', 'の'] },
    { id: 'h-gyo', label: 'H', section: 'gojuon', cells: ['は', 'ひ', 'ふ', 'へ', 'ほ'] },
    { id: 'm-gyo', label: 'M', section: 'gojuon', cells: ['ま', 'み', 'む', 'め', 'も'] },
    { id: 'y-gyo', label: 'Y', section: 'gojuon', cells: ['や', null, 'ゆ', null, 'よ'] },
    { id: 'r-gyo', label: 'R', section: 'gojuon', cells: ['ら', 'り', 'る', 'れ', 'ろ'] },
    { id: 'w-gyo', label: 'W', section: 'gojuon', cells: ['わ', null, null, null, 'を'] },
    { id: 'n-final', label: 'N̄', section: 'gojuon', cells: ['ん', null, null, null, null] },
];

const HIRAGANA_DAKUON_ROWS: GridRowDef[] = [
    { id: 'g-gyo', label: 'G', section: 'dakuon', cells: ['が', 'ぎ', 'ぐ', 'げ', 'ご'] },
    { id: 'z-gyo', label: 'Z', section: 'dakuon', cells: ['ざ', 'じ', 'ず', 'ぜ', 'ぞ'] },
    { id: 'd-gyo', label: 'D', section: 'dakuon', cells: ['だ', 'ぢ', 'づ', 'で', 'ど'] },
    { id: 'b-gyo', label: 'B', section: 'dakuon', cells: ['ば', 'び', 'ぶ', 'べ', 'ぼ'] },
    { id: 'p-gyo', label: 'P', section: 'dakuon', cells: ['ぱ', 'ぴ', 'ぷ', 'ぺ', 'ぽ'] },
];

const HIRAGANA_YOON_ROWS: GridRowDef[] = [
    { id: 'k-yoon', label: 'Ky', section: 'yoon', cells: ['きゃ', 'きゅ', 'きょ'] },
    { id: 's-yoon', label: 'Sh', section: 'yoon', cells: ['しゃ', 'しゅ', 'しょ'] },
    { id: 't-yoon', label: 'Ch', section: 'yoon', cells: ['ちゃ', 'ちゅ', 'ちょ'] },
    { id: 'n-yoon', label: 'Ny', section: 'yoon', cells: ['にゃ', 'にゅ', 'にょ'] },
    { id: 'h-yoon', label: 'Hy', section: 'yoon', cells: ['ひゃ', 'ひゅ', 'ひょ'] },
    { id: 'm-yoon', label: 'My', section: 'yoon', cells: ['みゃ', 'みゅ', 'みょ'] },
    { id: 'r-yoon', label: 'Ry', section: 'yoon', cells: ['りゃ', 'りゅ', 'りょ'] },
    { id: 'g-yoon', label: 'Gy', section: 'yoon', cells: ['ぎゃ', 'ぎゅ', 'ぎょ'] },
    { id: 'j-yoon', label: 'J', section: 'yoon', cells: ['じゃ', 'じゅ', 'じょ'] },
    { id: 'b-yoon', label: 'By', section: 'yoon', cells: ['びゃ', 'びゅ', 'びょ'] },
    { id: 'p-yoon', label: 'Py', section: 'yoon', cells: ['ぴゃ', 'ぴゅ', 'ぴょ'] },
];

const KATAKANA_GOJUON_ROWS: GridRowDef[] = [
    { id: 'a-gyo', label: 'A', section: 'gojuon', cells: ['ア', 'イ', 'ウ', 'エ', 'オ'] },
    { id: 'k-gyo', label: 'K', section: 'gojuon', cells: ['カ', 'キ', 'ク', 'ケ', 'コ'] },
    { id: 's-gyo', label: 'S', section: 'gojuon', cells: ['サ', 'シ', 'ス', 'セ', 'ソ'] },
    { id: 't-gyo', label: 'T', section: 'gojuon', cells: ['タ', 'チ', 'ツ', 'テ', 'ト'] },
    { id: 'n-gyo', label: 'N', section: 'gojuon', cells: ['ナ', 'ニ', 'ヌ', 'ネ', 'ノ'] },
    { id: 'h-gyo', label: 'H', section: 'gojuon', cells: ['ハ', 'ヒ', 'フ', 'ヘ', 'ホ'] },
    { id: 'm-gyo', label: 'M', section: 'gojuon', cells: ['マ', 'ミ', 'ム', 'メ', 'モ'] },
    { id: 'y-gyo', label: 'Y', section: 'gojuon', cells: ['ヤ', null, 'ユ', null, 'ヨ'] },
    { id: 'r-gyo', label: 'R', section: 'gojuon', cells: ['ラ', 'リ', 'ル', 'レ', 'ロ'] },
    { id: 'w-gyo', label: 'W', section: 'gojuon', cells: ['ワ', null, null, null, 'ヲ'] },
    { id: 'n-final', label: 'N̄ / ー', section: 'gojuon', cells: ['ン', 'ー', null, null, null] },
];

const KATAKANA_DAKUON_ROWS: GridRowDef[] = [
    { id: 'g-gyo', label: 'G', section: 'dakuon', cells: ['ガ', 'ギ', 'グ', 'ゲ', 'ゴ'] },
    { id: 'z-gyo', label: 'Z', section: 'dakuon', cells: ['ザ', 'ジ', 'ズ', 'ゼ', 'ゾ'] },
    { id: 'd-gyo', label: 'D', section: 'dakuon', cells: ['ダ', 'ヂ', 'ヅ', 'デ', 'ド'] },
    { id: 'b-gyo', label: 'B', section: 'dakuon', cells: ['バ', 'ビ', 'ブ', 'ベ', 'ボ'] },
    { id: 'p-gyo', label: 'P', section: 'dakuon', cells: ['パ', 'ピ', 'プ', 'ペ', 'ポ'] },
];

const KATAKANA_YOON_ROWS: GridRowDef[] = [
    { id: 'k-yoon', label: 'Ky', section: 'yoon', cells: ['キャ', 'キュ', 'キョ'] },
    { id: 's-yoon', label: 'Sh', section: 'yoon', cells: ['シャ', 'シュ', 'ショ'] },
    { id: 't-yoon', label: 'Ch', section: 'yoon', cells: ['チャ', 'チュ', 'チョ'] },
    { id: 'n-yoon', label: 'Ny', section: 'yoon', cells: ['ニャ', 'ニュ', 'ニョ'] },
    { id: 'h-yoon', label: 'Hy', section: 'yoon', cells: ['ヒャ', 'ヒュ', 'ヒョ'] },
    { id: 'm-yoon', label: 'My', section: 'yoon', cells: ['ミャ', 'ミュ', 'ミョ'] },
    { id: 'r-yoon', label: 'Ry', section: 'yoon', cells: ['リャ', 'リュ', 'リョ'] },
    { id: 'g-yoon', label: 'Gy', section: 'yoon', cells: ['ギャ', 'ギュ', 'ギョ'] },
    { id: 'j-yoon', label: 'J', section: 'yoon', cells: ['ジャ', 'ジュ', 'ジョ'] },
    { id: 'b-yoon', label: 'By', section: 'yoon', cells: ['ビャ', 'ビュ', 'ビョ'] },
    { id: 'p-yoon', label: 'Py', section: 'yoon', cells: ['ピャ', 'ピュ', 'ピョ'] },
];

const KATAKANA_GAIRAION_ROWS: GridRowDef[] = [
    { id: 'v-special', label: 'V', section: 'gairaion', cells: ['ヴァ', 'ヴィ', 'ヴ', 'ヴェ', 'ヴォ'] },
    { id: 'f-special', label: 'F', section: 'gairaion', cells: ['ファ', 'フィ', null, 'フェ', 'フォ'] },
    { id: 'tw-special', label: 'T/W', section: 'gairaion', cells: ['ティ', 'ウィ', 'ディ', 'ウェ', 'ウォ'] },
];

const SECTION_LABELS: Record<Exclude<SectionFilter, 'all'>, { title: string; jp: string; colHeaders: string[] }> = {
    gojuon: { title: 'Gojūon', jp: '五十音', colHeaders: ['a', 'i', 'u', 'e', 'o'] },
    dakuon: { title: 'Dakuon & Handakuon', jp: '濁音・半濁音', colHeaders: ['a', 'i', 'u', 'e', 'o'] },
    yoon: { title: 'Yōon', jp: '拗音', colHeaders: ['ya', 'yu', 'yo'] },
    gairaion: { title: 'Gairaion', jp: '外来音', colHeaders: ['a/i', 'i', 'u/di', 'e', 'o'] },
};

const GROUP_DISPLAY_NAMES: Record<string, string> = {
    'a-gyo': 'A-Gyō',
    'k-gyo': 'Ka-Gyō',
    's-gyo': 'Sa-Gyō',
    't-gyo': 'Ta-Gyō',
    'n-gyo': 'Na-Gyō',
    'h-gyo': 'Ha-Gyō',
    'm-gyo': 'Ma-Gyō',
    'y-gyo': 'Ya-Gyō',
    'r-gyo': 'Ra-Gyō',
    'w-gyo': 'Wa-Gyō',
    'n-final': 'N Akhiran',
    symbol: 'Simbol Panjang (Chōonpu)',
    'g-gyo': 'Ga-Gyō',
    'z-gyo': 'Za-Gyō',
    'd-gyo': 'Da-Gyō',
    'b-gyo': 'Ba-Gyō',
    'p-gyo': 'Pa-Gyō',
    'k-yoon': 'K-Yōon',
    's-yoon': 'S-Yōon',
    't-yoon': 'T-Yōon',
    'n-yoon': 'N-Yōon',
    'h-yoon': 'H-Yōon',
    'm-yoon': 'M-Yōon',
    'r-yoon': 'R-Yōon',
    'g-yoon': 'G-Yōon',
    'j-yoon': 'J-Yōon',
    'b-yoon': 'B-Yōon',
    'p-yoon': 'P-Yōon',
    'v-special': 'V-Series',
    'f-special': 'F-Series',
    'ti-di-special': 'Ti / Di Series',
    'w-special': 'W-Series',
};

interface InspectorContentProps {
    selected: CharRecord;
    isSansSerif: boolean;
    onToggleSansSerif: () => void;
    charMap: Map<string, CharRecord>;
    onSelectChar: (kana: string) => void;
}

const InspectorContent: React.FC<InspectorContentProps> = ({
    selected,
    isSansSerif,
    onToggleSansSerif,
    charMap,
    onSelectChar,
}) => {
    const confusables = (selected.confusable_with || [])
        .map(k => charMap.get(k))
        .filter((item): item is CharRecord => Boolean(item));

    return (
        <div className="flex flex-col space-y-5">
            {/* Character Showcase */}
            <div className="flex items-center justify-between">
                <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#DF7956]/15 text-[#DF7956] font-outfit mb-1">
                        {selected.category === 'hiragana' ? 'Hiragana' : 'Katakana'} • {GROUP_DISPLAY_NAMES[selected.group] || selected.group}
                    </span>
                    <div className="text-3xl sm:text-4xl font-arbutus text-[#5C3A21] leading-none mt-1">
                        {selected.romaji === '-' ? 'Chōonpu (-)' : selected.romaji}
                    </div>
                </div>
                <button
                    type="button"
                    onClick={onToggleSansSerif}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-white border border-[#DF7956]/30 hover:border-[#DF7956] text-xs font-outfit font-semibold text-[#5C3A21] transition-colors cursor-pointer"
                >
                    <Type className="w-3.5 h-3.5 text-[#DF7956]" />
                    <span>{isSansSerif ? 'Sans-Serif' : 'Serif'}</span>
                </button>
            </div>

            {/* Big Display */}
            <div className="bg-[#FFF5F2] border border-[#DF7956]/25 rounded-3xl py-6 px-4 flex flex-col items-center justify-center relative">
                <span
                    className={`text-[108px] sm:text-[128px] leading-none text-[#5C3A21] select-all ${isSansSerif ? 'font-sans' : 'font-serif'}`}
                >
                    {selected.char}
                </span>

                {/* Side-by-side Serif vs Sans-Serif comparison */}
                <div className="grid grid-cols-2 gap-3 w-full mt-5 pt-4 border-t border-[#DF7956]/15 text-center">
                    <div className="bg-white/75 rounded-2xl py-2 px-3">
                        <span className="block text-[10px] uppercase tracking-wider font-outfit font-semibold text-[#5C3A21]/60 mb-1">
                            Serif (明朝)
                        </span>
                        <span className="font-serif text-3xl text-[#5C3A21]">{selected.char}</span>
                    </div>
                    <div className="bg-white/75 rounded-2xl py-2 px-3">
                        <span className="block text-[10px] uppercase tracking-wider font-outfit font-semibold text-[#5C3A21]/60 mb-1">
                            Sans-Serif (ゴシック)
                        </span>
                        <span className="font-sans text-3xl text-[#5C3A21]">{selected.char}</span>
                    </div>
                </div>
            </div>

            {/* Confusable With Section */}
            <div className="bg-amber-50/75 border border-amber-300/60 rounded-2xl p-4">
                <div className="flex items-center space-x-2 text-amber-900 mb-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <h3 className="font-arbutus text-base">Hati-hati mirip dengan...</h3>
                </div>

                {confusables.length > 0 ? (
                    <>
                        <p className="font-outfit text-xs text-amber-900/75 mb-3 leading-relaxed">
                            Klik salah satu huruf di bawah untuk langsung membandingkan bentuknya:
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                            {confusables.map(item => (
                                <button
                                    key={item.char}
                                    type="button"
                                    onClick={() => onSelectChar(item.char)}
                                    className="flex flex-col items-center justify-center p-2.5 rounded-2xl bg-white hover:bg-[#FFF3F0] border border-amber-200 hover:border-[#DF7956] transition-all shadow-xs active:scale-95 cursor-pointer"
                                >
                                    <span className={`text-3xl leading-none text-[#5C3A21] mb-1 ${isSansSerif ? 'font-sans' : 'font-serif'}`}>
                                        {item.char}
                                    </span>
                                    <span className="text-xs font-outfit font-bold text-[#DF7956]">
                                        {item.romaji}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </>
                ) : (
                    <p className="font-outfit text-xs text-amber-900/75 leading-relaxed">
                        Huruf ini memiliki bentuk yang cukup khas dan tidak memiliki pasangan pengecoh khusus dalam daftar huruf mirip.
                    </p>
                )}
            </div>
        </div>
    );
};

const KanaChartContent: React.FC = () => {
    const searchParams = useSearchParams();
    const initialTab: KanaCategory = searchParams.get('tab') === 'katakana' ? 'katakana' : 'hiragana';

    const [category, setCategory] = useState<KanaCategory>(initialTab);
    const [sectionFilter, setSectionFilter] = useState<SectionFilter>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [isSansSerif, setIsSansSerif] = useState(false);
    const [selectedKanaByCat, setSelectedKanaByCat] = useState<Record<KanaCategory, string>>({
        hiragana: 'あ',
        katakana: 'シ',
    });
    const [showMobileDetail, setShowMobileDetail] = useState(false);
    const [showGuide, setShowGuide] = useState(false);

    const charMap = useMemo(() => {
        const map = new Map<string, CharRecord>();
        for (const item of charsData) {
            if (item.category === category) {
                map.set(item.char, item);
            }
        }
        return map;
    }, [category]);

    const selectedChar = useMemo(() => {
        const desired = selectedKanaByCat[category];
        return charMap.get(desired) || charsData.find(c => c.category === category)!;
    }, [category, charMap, selectedKanaByCat]);

    const sectionsToRender = useMemo(() => {
        const allSections: Array<{ key: Exclude<SectionFilter, 'all'>; rows: GridRowDef[] }> =
            category === 'hiragana'
                ? [
                      { key: 'gojuon', rows: HIRAGANA_GOJUON_ROWS },
                      { key: 'dakuon', rows: HIRAGANA_DAKUON_ROWS },
                      { key: 'yoon', rows: HIRAGANA_YOON_ROWS },
                  ]
                : [
                      { key: 'gojuon', rows: KATAKANA_GOJUON_ROWS },
                      { key: 'dakuon', rows: KATAKANA_DAKUON_ROWS },
                      { key: 'yoon', rows: KATAKANA_YOON_ROWS },
                      { key: 'gairaion', rows: KATAKANA_GAIRAION_ROWS },
                  ];

        const filteredByTab =
            sectionFilter === 'all' ? allSections : allSections.filter(s => s.key === sectionFilter);

        const q = searchQuery.trim().toLowerCase();
        if (!q) return filteredByTab;

        return filteredByTab
            .map(sec => ({
                ...sec,
                rows: sec.rows.filter(row =>
                    row.cells.some(k => {
                        if (!k) return false;
                        const entry = charMap.get(k);
                        if (!entry) return false;
                        return (
                            entry.char.includes(q) ||
                            entry.romaji.toLowerCase().includes(q) ||
                            row.label.toLowerCase().includes(q)
                        );
                    })
                ),
            }))
            .filter(sec => sec.rows.length > 0);
    }, [category, sectionFilter, searchQuery, charMap]);

    const handleCategorySwitch = (nextCat: KanaCategory) => {
        setCategory(nextCat);
        if (nextCat === 'hiragana' && sectionFilter === 'gairaion') {
            setSectionFilter('all');
        }
        setShowMobileDetail(false);
    };

    const handleSelectChar = (kana: string, openModalOnMobile = false) => {
        setSelectedKanaByCat(prev => ({ ...prev, [category]: kana }));
        if (openModalOnMobile) {
            setShowMobileDetail(true);
        }
    };

    const totalCategoryChars = useMemo(
        () => charsData.filter(c => c.category === category).length,
        [category]
    );

    return (
        <div className="min-h-screen bg-transparent p-4 sm:p-6 md:p-8 font-sans text-[#5C3A21] relative">
            <GuideModal isOpen={showGuide} onClose={() => setShowGuide(false)} kanaCategory={category} />

            {/* Mobile Inspector Modal */}
            {showMobileDetail && selectedChar && (
                <div
                    className="lg:hidden fixed inset-0 z-[105] flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-sm p-3 sm:p-4 animate-fadein"
                    onClick={() => setShowMobileDetail(false)}
                >
                    <div
                        className="w-full max-w-md bg-white border-2 border-[#DF7956]/40 rounded-3xl p-5 shadow-2xl relative animate-popup max-h-[88vh] overflow-y-auto"
                        onClick={e => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setShowMobileDetail(false)}
                            aria-label="Tutup detail karakter"
                            className="absolute top-3.5 right-3.5 p-2 rounded-full hover:bg-black/5 text-[#5C3A21]/60 cursor-pointer"
                        >
                            <X className="w-5 h-5" />
                        </button>
                        <InspectorContent
                            selected={selectedChar}
                            isSansSerif={isSansSerif}
                            onToggleSansSerif={() => setIsSansSerif(v => !v)}
                            charMap={charMap}
                            onSelectChar={k => handleSelectChar(k, true)}
                        />
                    </div>
                </div>
            )}

            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <header className="flex flex-wrap items-center justify-between gap-3 mb-6 animate-header-enter">
                    <div className="flex items-center space-x-3">
                        <Link
                            href="/home"
                            prefetch={true}
                            className="p-2.5 rounded-full bg-white/75 hover:bg-white border border-[#DF7956]/25 text-[#5C3A21] hover:text-[#DF7956] transition-colors shadow-xs"
                            aria-label="Kembali ke beranda"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </Link>
                        <div>
                            <div className="flex items-center space-x-2">
                                <BookOpen className="w-5 h-5 text-[#DF7956]" />
                                <h1 className="font-arbutus text-2xl sm:text-3xl text-[#5C3A21]">
                                    Tabel Referensi Kana
                                </h1>
                            </div>
                            <p className="font-outfit text-xs sm:text-sm text-[#5C3A21]/70">
                                五十音表 • {totalCategoryChars} karakter {category === 'hiragana' ? 'Hiragana' : 'Katakana'} lengkap dengan tips huruf mirip
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center space-x-2">
                        <button
                            type="button"
                            onClick={() => setIsSansSerif(v => !v)}
                            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-full bg-white/80 hover:bg-white border border-[#DF7956]/30 text-xs font-outfit font-semibold text-[#5C3A21] shadow-xs cursor-pointer transition-all"
                        >
                            <Type className="w-4 h-4 text-[#DF7956]" />
                            <span>Font: {isSansSerif ? 'Sans-Serif' : 'Serif'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowGuide(true)}
                            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-full bg-white/80 hover:bg-white border border-[#DF7956]/30 text-xs font-outfit font-semibold text-[#5C3A21] shadow-xs cursor-pointer transition-all"
                        >
                            <HelpCircle className="w-4 h-4 text-[#DF7956]" />
                            <span>Panduan</span>
                        </button>
                    </div>
                </header>

                {/* Filter & Category Controls */}
                <div className="bg-white/75 backdrop-blur-sm border border-[#DF7956]/25 rounded-3xl p-4 sm:p-5 mb-6 shadow-sm space-y-3.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        {/* Category Tabs */}
                        <div className="inline-flex p-1 bg-[#FFF3F0] border border-[#DF7956]/20 rounded-2xl w-fit">
                            <button
                                type="button"
                                onClick={() => handleCategorySwitch('hiragana')}
                                className={`px-4 py-2 rounded-xl font-outfit text-sm font-bold transition-all cursor-pointer ${
                                    category === 'hiragana'
                                        ? 'bg-[#DF7956] text-white shadow-sm'
                                        : 'text-[#5C3A21]/75 hover:text-[#5C3A21]'
                                }`}
                            >
                                Hiragana (ひらがな)
                            </button>
                            <button
                                type="button"
                                onClick={() => handleCategorySwitch('katakana')}
                                className={`px-4 py-2 rounded-xl font-outfit text-sm font-bold transition-all cursor-pointer ${
                                    category === 'katakana'
                                        ? 'bg-[#DF7956] text-white shadow-sm'
                                        : 'text-[#5C3A21]/75 hover:text-[#5C3A21]'
                                }`}
                            >
                                Katakana (カタカナ)
                            </button>
                        </div>

                        {/* Search Input */}
                        <div className="relative w-full sm:w-64">
                            <Search className="w-4 h-4 text-[#5C3A21]/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                placeholder="Cari kana / romaji (mis. shi, ツ)..."
                                className="w-full pl-9 pr-8 py-2 rounded-xl bg-white border border-[#DF7956]/25 focus:border-[#DF7956] focus:outline-none text-xs sm:text-sm font-outfit text-[#5C3A21] placeholder:text-[#5C3A21]/40"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    aria-label="Hapus pencarian"
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5C3A21]/45 hover:text-[#5C3A21] cursor-pointer"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Section Filter Chips */}
                    <div className="flex flex-wrap items-center gap-2">
                        {(
                            [
                                { id: 'all', label: 'Semua Bagian' },
                                { id: 'gojuon', label: 'Gojūon (五十音)' },
                                { id: 'dakuon', label: 'Dakuon & Handakuon' },
                                { id: 'yoon', label: 'Yōon (拗音)' },
                                ...(category === 'katakana'
                                    ? [{ id: 'gairaion', label: 'Gairaion (外来音)' }]
                                    : []),
                            ] as Array<{ id: SectionFilter; label: string }>
                        ).map(tab => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setSectionFilter(tab.id)}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-outfit font-semibold transition-all cursor-pointer ${
                                    sectionFilter === tab.id
                                        ? 'bg-[#5C3A21] text-white shadow-xs'
                                        : 'bg-white/80 text-[#5C3A21]/80 border border-[#DF7956]/20 hover:border-[#DF7956]/60'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Main Content Grid: Matrix Left + Sticky Inspector Right */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Kana Grids */}
                    <div className="lg:col-span-7 space-y-6">
                        {sectionsToRender.length === 0 ? (
                            <div className="bg-white/75 border border-[#DF7956]/25 rounded-3xl p-8 text-center font-outfit text-sm text-[#5C3A21]/70">
                                Tidak ada huruf yang cocok dengan pencarian &ldquo;{searchQuery}&rdquo;.
                            </div>
                        ) : (
                            sectionsToRender.map(sec => {
                                const meta = SECTION_LABELS[sec.key];
                                const colCount = meta.colHeaders.length;
                                const q = searchQuery.trim().toLowerCase();

                                return (
                                    <section
                                        key={sec.key}
                                        className="bg-white/80 backdrop-blur-sm border border-[#DF7956]/25 rounded-3xl p-4 sm:p-6 shadow-sm"
                                    >
                                        <div className="flex items-baseline justify-between mb-4 pb-2.5 border-b border-[#DF7956]/15">
                                            <div className="flex items-baseline space-x-2.5">
                                                <h2 className="font-arbutus text-xl sm:text-2xl text-[#5C3A21]">
                                                    {meta.title}
                                                </h2>
                                                <span className="font-serif text-sm sm:text-base text-[#DF7956]">
                                                    {meta.jp}
                                                </span>
                                            </div>
                                            <span className="text-[11px] font-outfit text-[#5C3A21]/55">
                                                Klik huruf untuk detail
                                            </span>
                                        </div>

                                        {/* Column headers */}
                                        <div
                                            className={`grid gap-2 mb-2 pl-9 sm:pl-12 ${
                                                colCount === 3 ? 'grid-cols-3' : 'grid-cols-5'
                                            }`}
                                        >
                                            {meta.colHeaders.map((col, idx) => (
                                                <div
                                                    key={idx}
                                                    className="text-center text-xs sm:text-sm font-outfit font-bold uppercase tracking-wider text-[#5C3A21]/50"
                                                >
                                                    {col}
                                                </div>
                                            ))}
                                        </div>

                                        <div className="space-y-2">
                                            {sec.rows.map(row => (
                                                <div key={row.id} className="flex items-center gap-2">
                                                    <div className="w-7 sm:w-10 text-right pr-1 text-xs sm:text-sm font-outfit font-bold text-[#5C3A21]/55 shrink-0">
                                                        {row.label}
                                                    </div>
                                                    <div
                                                        className={`flex-1 grid gap-2 ${
                                                            colCount === 3 ? 'grid-cols-3' : 'grid-cols-5'
                                                        }`}
                                                    >
                                                        {row.cells.map((kana, cIdx) => {
                                                            if (!kana) {
                                                                return (
                                                                    <div
                                                                        key={cIdx}
                                                                        className="h-20 sm:h-24 rounded-2xl bg-[#FFF5F2]/50 border border-dashed border-[#DF7956]/10 flex items-center justify-center text-[#5C3A21]/20 text-sm select-none"
                                                                    >
                                                                        ·
                                                                    </div>
                                                                );
                                                            }
                                                            const record = charMap.get(kana);
                                                            const isSelected = selectedChar?.char === kana;
                                                            const isMatch =
                                                                q.length > 0 &&
                                                                record &&
                                                                (record.char.includes(q) ||
                                                                    record.romaji.toLowerCase().includes(q));

                                                            return (
                                                                <button
                                                                    key={kana}
                                                                    type="button"
                                                                    onClick={() => handleSelectChar(kana, true)}
                                                                    className={`h-20 sm:h-24 rounded-2xl flex flex-col items-center justify-center transition-all cursor-pointer ${
                                                                        isSelected
                                                                            ? 'bg-[#DF7956] text-white shadow-md scale-[1.03] ring-2 ring-[#DF7956]/40'
                                                                            : isMatch
                                                                              ? 'bg-amber-100 text-[#5C3A21] border-2 border-amber-400'
                                                                              : 'bg-[#FFF5F2] hover:bg-[#FFE8E0] text-[#5C3A21] border border-[#DF7956]/20'
                                                                    }`}
                                                                >
                                                                    <span
                                                                        className={`text-2xl sm:text-[34px] md:text-4xl leading-none mb-1.5 ${
                                                                            isSansSerif ? 'font-sans' : 'font-serif'
                                                                        }`}
                                                                    >
                                                                        {kana}
                                                                    </span>
                                                                    <span
                                                                        className={`text-xs sm:text-sm font-outfit font-semibold leading-none ${
                                                                            isSelected ? 'text-white/90' : 'text-[#5C3A21]/65'
                                                                        }`}
                                                                    >
                                                                        {record?.romaji || ''}
                                                                    </span>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </section>
                                );
                            })
                        )}
                    </div>

                    {/* Desktop Sticky Inspector Panel */}
                    <aside className="hidden lg:block lg:col-span-5 sticky top-6">
                        <div className="bg-white/90 backdrop-blur-sm border-2 border-[#DF7956]/30 rounded-3xl p-6 shadow-md">
                            {selectedChar && (
                                <InspectorContent
                                    selected={selectedChar}
                                    isSansSerif={isSansSerif}
                                    onToggleSansSerif={() => setIsSansSerif(v => !v)}
                                    charMap={charMap}
                                    onSelectChar={k => handleSelectChar(k, false)}
                                />
                            )}
                        </div>
                    </aside>
                </div>
            </div>
        </div>
    );
};

const KanaChartPage: React.FC = () => {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen flex items-center justify-center font-outfit text-[#5C3A21]/60">
                    Memuat Tabel Kana...
                </div>
            }
        >
            <KanaChartContent />
        </Suspense>
    );
};

export default KanaChartPage;

