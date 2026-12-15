"use client";

import React, { useEffect } from 'react';
import Link from 'next/link';
import { X, Star, HelpCircle, Compass, BookOpen, ArrowRight } from 'lucide-react';
import { PetalSVG } from './PetalSVG';

interface GuideModalProps {
    isOpen: boolean;
    onClose: () => void;
    kanaCategory?: 'hiragana' | 'katakana';
}

export const GuideModal: React.FC<GuideModalProps> = ({
    isOpen,
    onClose,
    kanaCategory = 'hiragana',
}) => {
    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm animate-fadein"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="guide-modal-title"
        >
            <div
                className="w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-[#FFF5F2] border-2 border-[#DF7956]/40 rounded-3xl p-5 sm:p-8 shadow-2xl text-[#5C3A21] relative animate-popup"
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    onClick={onClose}
                    aria-label="Tutup panduan"
                    className="absolute top-4 right-4 sm:top-6 sm:right-6 p-2 rounded-full hover:bg-black/5 text-[#5C3A21]/60 hover:text-[#5C3A21] transition-colors cursor-pointer"
                >
                    <X className="w-6 h-6" />
                </button>

                {/* Header */}
                <div className="flex items-center space-x-3 mb-5 pr-8">
                    <div className="w-11 h-11 rounded-2xl bg-[#DF7956]/15 text-[#DF7956] flex items-center justify-center shrink-0">
                        <HelpCircle className="w-6 h-6" />
                    </div>
                    <div>
                        <h2 id="guide-modal-title" className="font-arbutus text-2xl sm:text-3xl leading-tight">
                            Panduan Belajar Hiiro
                        </h2>
                        <p className="font-outfit text-xs sm:text-sm text-[#5C3A21]/70">
                            Cara kerja penilaian Bintang, Kelopak, dan alur ujian kurikulum
                        </p>
                    </div>
                </div>

                <div className="space-y-4 font-outfit">
                    {/* 1. 3 Bintang */}
                    <section className="bg-white/80 border border-[#DF7956]/25 rounded-2xl p-4 sm:p-5">
                        <div className="flex items-center space-x-2 mb-2.5">
                            <Star className="w-5 h-5 text-[#D97706] fill-[#F59E0B] shrink-0" />
                            <h3 className="font-arbutus text-lg sm:text-xl">1. Cara Meraih 3 Bintang (★)</h3>
                        </div>
                        <ul className="space-y-1.5 text-xs sm:text-sm text-[#5C3A21]/90 leading-relaxed">
                            <li className="flex items-start space-x-2">
                                <span className="font-bold text-[#DF7956] shrink-0">★1</span>
                                <span>Menyelesaikan permainan sebelum waktu dan nyawa habis (<em>Mugen</em>: skor ≥ 20).</span>
                            </li>
                            <li className="flex items-start space-x-2">
                                <span className="font-bold text-[#DF7956] shrink-0">★2</span>
                                <span>Menuntaskan tahap tanpa kehilangan satu pun nyawa (<em>Mugen</em>: skor ≥ 40).</span>
                            </li>
                            <li className="flex items-start space-x-2">
                                <span className="font-bold text-[#DF7956] shrink-0">★3</span>
                                <span>Menyelesaikan tahap dengan sisa waktu minimal <strong>15 detik</strong> — atau setengah durasi bila timer &lt; 30 detik (<em>Mugen</em>: skor ≥ 60).</span>
                            </li>
                        </ul>
                    </section>

                    {/* 2. 5 Kelopak */}
                    <section className="bg-white/80 border border-[#DF7956]/25 rounded-2xl p-4 sm:p-5">
                        <div className="flex items-center space-x-2 mb-2.5">
                            <PetalSVG isFilled={true} className="w-4 h-5 text-[#DF7956] shrink-0" />
                            <h3 className="font-arbutus text-lg sm:text-xl">2. Cara Kerja 5 Kelopak (Streak &amp; Rekor)</h3>
                        </div>
                        <ul className="space-y-1.5 text-xs sm:text-sm text-[#5C3A21]/90 leading-relaxed">
                            <li>
                                • Meraih <strong>3 bintang berturut-turut</strong> pada tahap yang sama akan menambah <strong>+1 kelopak aktif</strong> (maksimal 5 kelopak per tahap).
                            </li>
                            <li>
                                • Jika gagal atau meraih kurang dari 3 bintang, <strong>streak kelopak aktif kembali ke 0</strong>, namun <strong>rekor kelopak tertinggi (kelopak transparan)</strong> tetap tersimpan permanen dan dipakai untuk membuka ujian.
                            </li>
                        </ul>
                    </section>

                    {/* 3. Alur Kurikulum */}
                    <section className="bg-white/80 border border-[#DF7956]/25 rounded-2xl p-4 sm:p-5">
                        <div className="flex items-center space-x-2 mb-2.5">
                            <Compass className="w-5 h-5 text-[#7D4E94] shrink-0" />
                            <h3 className="font-arbutus text-lg sm:text-xl">3. Alur Kurikulum &amp; Ujian</h3>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm text-[#5C3A21]/90">
                            <div className="bg-[#FFF5F2] border border-[#DF7956]/20 rounded-xl p-3">
                                <p className="font-bold text-[#C15A3D] mb-0.5">Regular (Per Baris / Gyō)</p>
                                <p className="text-xs leading-relaxed opacity-85">
                                    Latihan pengenalan huruf &amp; urutan. Kumpulkan bintang (★) untuk membuka baris huruf berikutnya.
                                </p>
                            </div>
                            <div className="bg-[#FFF5F2] border border-[#DF7956]/20 rounded-xl p-3">
                                <p className="font-bold text-[#C15A3D] mb-0.5">Shōtesuto (小テスト)</p>
                                <p className="text-xs leading-relaxed opacity-85">
                                    Ujian evaluasi tiap 3 baris huruf. Dibuka menggunakan jumlah kelopak tertinggi (🌸).
                                </p>
                            </div>
                            <div className="bg-[#FFF5F2] border border-[#7D4E94]/20 rounded-xl p-3">
                                <p className="font-bold text-[#7D4E94] mb-0.5">Shiken (試験)</p>
                                <p className="text-xs leading-relaxed opacity-85">
                                    Ujian komprehensif per bagian. Terbuka setelah seluruh tahap sebelumnya selesai dan kelopak mencukupi.
                                </p>
                            </div>
                            <div className="bg-[#FFF5F2] border border-[#7D4E94]/20 rounded-xl p-3">
                                <p className="font-bold text-[#7D4E94] mb-0.5">Daishiken: Honshiken &amp; Mugen</p>
                                <p className="text-xs leading-relaxed opacity-85">
                                    Ujian akhir kategori: <strong>Honshiken</strong> (4 kuis kosakata &amp; kalimat) dan <strong>Mugen</strong> (mode <em>endless</em> pencetak rekor skor).
                                </p>
                            </div>
                        </div>
                    </section>

                    {/* Tips + Quick link to Kana Chart */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-[#FFE8E0]/70 border border-[#DF7956]/25 rounded-2xl p-3.5 text-xs sm:text-sm">
                        <p className="text-[#5C3A21]/85 leading-relaxed">
                            <strong>Tips:</strong> Gunakan toggle <strong>Serif vs Sans-Serif</strong> saat belajar agar terbiasa mengenali bentuk cetakan buku maupun tampilan layar.
                        </p>
                        <Link
                            href={`/kana?tab=${kanaCategory}`}
                            onClick={onClose}
                            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-[#DF7956] hover:bg-[#c96645] text-white font-semibold text-xs whitespace-nowrap transition-colors shrink-0"
                        >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>Buka Tabel Kana</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
};

