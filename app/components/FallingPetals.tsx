"use client";

import React from 'react';
import { PetalSVG } from './PetalSVG';
import '../styles/falling-petals.css';

interface FallingPetalsProps {
    color?: string;
    isDimmed?: boolean;
}

interface Particle {
    id: number;
    left: number; // percentage (0 - 100)
    size: number; // px
    fallDuration: number; // seconds
    fallDelay: number; // negative seconds for immediate immersion
    swayDuration: number; // seconds
    swayDelay: number; // seconds
    swayType: 1 | 2 | 3 | 4;
    opacity: number;
    isPetal: boolean;
}

// Deterministic set of particles for hydration consistency
const PARTICLES: Particle[] = [
    { id: 0, left: 3, size: 10, fallDuration: 15, fallDelay: -1.2, swayDuration: 3.8, swayDelay: 0, swayType: 1, opacity: 0.14, isPetal: false },
    { id: 1, left: 8, size: 18, fallDuration: 18, fallDelay: -5.4, swayDuration: 4.6, swayDelay: -2.1, swayType: 2, opacity: 0.18, isPetal: true },
    { id: 2, left: 14, size: 24, fallDuration: 22, fallDelay: -11.0, swayDuration: 5.4, swayDelay: -4.3, swayType: 3, opacity: 0.22, isPetal: true },
    { id: 3, left: 19, size: 12, fallDuration: 16, fallDelay: -14.8, swayDuration: 4.0, swayDelay: -1.5, swayType: 4, opacity: 0.15, isPetal: false },
    { id: 4, left: 24, size: 21, fallDuration: 20, fallDelay: -3.6, swayDuration: 4.8, swayDelay: -3.2, swayType: 1, opacity: 0.25, isPetal: true },
    { id: 5, left: 28, size: 16, fallDuration: 17, fallDelay: -8.9, swayDuration: 5.2, swayDelay: -0.8, swayType: 2, opacity: 0.17, isPetal: true },
    { id: 6, left: 34, size: 22, fallDuration: 23, fallDelay: -17.2, swayDuration: 5.8, swayDelay: -4.5, swayType: 3, opacity: 0.20, isPetal: true },
    { id: 7, left: 39, size: 9, fallDuration: 14, fallDelay: -6.1, swayDuration: 3.6, swayDelay: -2.7, swayType: 4, opacity: 0.13, isPetal: false },
    { id: 8, left: 44, size: 19, fallDuration: 19, fallDelay: -12.4, swayDuration: 4.4, swayDelay: -1.9, swayType: 1, opacity: 0.21, isPetal: true },
    { id: 9, left: 49, size: 25, fallDuration: 24, fallDelay: -18.6, swayDuration: 5.6, swayDelay: -3.8, swayType: 2, opacity: 0.26, isPetal: true },
    { id: 10, left: 53, size: 15, fallDuration: 16, fallDelay: -4.5, swayDuration: 4.2, swayDelay: -0.5, swayType: 3, opacity: 0.16, isPetal: true },
    { id: 11, left: 58, size: 11, fallDuration: 15, fallDelay: -9.8, swayDuration: 3.9, swayDelay: -2.4, swayType: 4, opacity: 0.14, isPetal: false },
    { id: 12, left: 63, size: 20, fallDuration: 21, fallDelay: -15.1, swayDuration: 5.0, swayDelay: -4.1, swayType: 1, opacity: 0.22, isPetal: true },
    { id: 13, left: 67, size: 17, fallDuration: 18, fallDelay: -2.3, swayDuration: 4.7, swayDelay: -1.2, swayType: 2, opacity: 0.19, isPetal: true },
    { id: 14, left: 72, size: 23, fallDuration: 22, fallDelay: -10.5, swayDuration: 5.5, swayDelay: -3.5, swayType: 3, opacity: 0.24, isPetal: true },
    { id: 15, left: 76, size: 10, fallDuration: 14, fallDelay: -7.7, swayDuration: 3.7, swayDelay: -0.9, swayType: 4, opacity: 0.13, isPetal: false },
    { id: 16, left: 81, size: 19, fallDuration: 19, fallDelay: -16.3, swayDuration: 4.5, swayDelay: -2.8, swayType: 1, opacity: 0.20, isPetal: true },
    { id: 17, left: 85, size: 24, fallDuration: 23, fallDelay: -3.9, swayDuration: 5.7, swayDelay: -4.7, swayType: 2, opacity: 0.25, isPetal: true },
    { id: 18, left: 89, size: 14, fallDuration: 17, fallDelay: -13.2, swayDuration: 4.1, swayDelay: -1.6, swayType: 3, opacity: 0.16, isPetal: true },
    { id: 19, left: 93, size: 11, fallDuration: 15, fallDelay: -8.1, swayDuration: 3.5, swayDelay: -2.2, swayType: 4, opacity: 0.14, isPetal: false },
    { id: 20, left: 96, size: 20, fallDuration: 20, fallDelay: -19.5, swayDuration: 4.9, swayDelay: -3.9, swayType: 1, opacity: 0.23, isPetal: true },
    { id: 21, left: 6, size: 15, fallDuration: 17, fallDelay: -13.5, swayDuration: 4.3, swayDelay: -0.7, swayType: 2, opacity: 0.17, isPetal: true },
    { id: 22, left: 30, size: 13, fallDuration: 16, fallDelay: -2.8, swayDuration: 4.0, swayDelay: -2.9, swayType: 3, opacity: 0.15, isPetal: true },
    { id: 23, left: 55, size: 22, fallDuration: 21, fallDelay: -7.2, swayDuration: 5.3, swayDelay: -1.8, swayType: 1, opacity: 0.21, isPetal: true },
    { id: 24, left: 78, size: 16, fallDuration: 18, fallDelay: -12.0, swayDuration: 4.6, swayDelay: -4.0, swayType: 2, opacity: 0.18, isPetal: true },
    { id: 25, left: 41, size: 12, fallDuration: 15, fallDelay: -16.0, swayDuration: 3.8, swayDelay: -1.1, swayType: 4, opacity: 0.13, isPetal: false },
];

export const FallingPetals: React.FC<FallingPetalsProps> = ({ color = '#DF7956', isDimmed = false }) => {
    return (
        <div 
            className="absolute inset-0 pointer-events-none overflow-hidden transition-all duration-700 ease-out"
            style={{ 
                color,
                filter: isDimmed ? 'blur(3.5px)' : 'blur(0px)',
                opacity: isDimmed ? 0.35 : 1,
            }}
            aria-hidden="true"
        >
            {PARTICLES.map((p) => (
                <div
                    key={p.id}
                    className="absolute top-0 will-change-transform"
                    style={{
                        left: `${p.left}%`,
                        animation: `fallingPetal ${p.fallDuration}s linear ${p.fallDelay}s infinite`,
                    }}
                >
                    <div
                        style={{
                            width: `${p.size}px`,
                            height: `${p.size * (p.isPetal ? 1.32 : 1)}px`,
                            opacity: p.opacity,
                            animation: `swayPetal${p.swayType} ${p.swayDuration}s ease-in-out ${p.swayDelay}s infinite`,
                        }}
                    >
                        {p.isPetal ? (
                            <PetalSVG
                                isFilled={true}
                                showStroke={false}
                                className="w-full h-full drop-shadow-sm"
                            />
                        ) : (
                            <div className="w-full h-full rounded-full bg-current blur-[0.4px]" />
                        )}
                    </div>
                </div>
            ))}
        </div>
    );
};

