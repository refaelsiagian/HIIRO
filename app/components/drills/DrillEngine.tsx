"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { Pause, Heart, Ban, Clock } from 'lucide-react';
import { CountdownOverlay } from './overlays/CountdownOverlay';
import { PostGameOverlay } from './overlays/PostGameOverlay';
import { PauseOverlay } from './overlays/PauseOverlay';
import { getTierTheme } from '../../data/theme/tierThemes';

interface DrillEngineProps {
    category: string;
    section: string;
    groupId: string;
    stageId: string;
    mode?: string;
    maxTime: number; // e.g. 60
    maxLives: number; // e.g. 3
    targetScore: number; // How many correct answers to win
    engineMode?: 'standard' | 'endless';
    bonusTime?: {
        everyAnswers?: number;
        addSeconds: number;
        description?: string;
    };
    starThresholds?: [number, number, number];
    rulesPreset?: 'standard' | 'endless';
    children: (props: {
        onCorrect: () => void;
        onWrong: () => void;
        isSansSerif: boolean;
        onToggleSansSerif: () => void;
        isActive?: boolean;
        addBonusTime?: (seconds?: number) => void;
    }) => React.ReactNode;
    onClose: () => void;
    isSansSerif: boolean;
    onToggleSansSerif: () => void;
}

const DrillEngine: React.FC<DrillEngineProps> = ({
    category,
    section,
    groupId,
    stageId,
    maxTime,
    maxLives,
    targetScore,
    engineMode = 'standard',
    bonusTime,
    starThresholds,
    rulesPreset,
    children,
    onClose,
    isSansSerif,
    onToggleSansSerif
}) => {
    const isEndless = engineMode === 'endless';
    const thresholds = useMemo<[number, number, number]>(
        () => starThresholds || [20, 40, 60],
        [starThresholds]
    );

    const { completeStage, failStage, petals, highestPetals } = useGameStore();
    const currentPetals = petals[category]?.[section]?.[groupId]?.[stageId] || 0;
    const stageHighestPetals = highestPetals?.[category]?.[section]?.[groupId]?.[stageId] || currentPetals;

    const [timeLeft, setTimeLeft] = useState(maxTime);
    const [lives, setLives] = useState(maxLives);
    const [score, setScore] = useState(0);
    const [gameState, setGameState] = useState<'ready' | 'playing' | 'finished'>('ready');
    const [isPaused, setIsPaused] = useState(false);
    const [hasPaused, setHasPaused] = useState(false);
    const [isClosingOverlay, setIsClosingOverlay] = useState(false);
    const [resetKey, setResetKey] = useState(0);
    const [bonusNotification, setBonusNotification] = useState<{ id: number; text: string } | null>(null);
    const latestStatsRef = useRef({ score: 0, lives: maxLives, timeLeft: maxTime });

    useEffect(() => {
        latestStatsRef.current = { score, lives, timeLeft };
    }, [score, lives, timeLeft]);

    const triggerBonusTime = useCallback((seconds?: number) => {
        const bonusAmount = seconds !== undefined ? seconds : (bonusTime?.addSeconds ?? 5);
        setTimeLeft(prev => prev + bonusAmount);
        setBonusNotification({ id: Date.now(), text: `+${bonusAmount}s` });
        setTimeout(() => {
            setBonusNotification(null);
        }, 1200);
    }, [bonusTime?.addSeconds]);

    const cat = (category === 'katakana' ? 'katakana' : 'hiragana') as 'hiragana' | 'katakana';
    const theme = getTierTheme(cat, groupId);
    const room = theme.room;
    const isFinal = groupId.startsWith('daishiken');
    const finalRoom = getTierTheme(cat, 'daishiken').room;
    const activeRoom = isFinal ? finalRoom : room;

    const finishGame = useCallback((success: boolean, finalStats: { score: number; lives: number; timeLeft: number }) => {
        setGameState('finished');

        if (isEndless) {
            let stars = 0;
            if (finalStats.score >= thresholds[2]) stars = 3;
            else if (finalStats.score >= thresholds[1]) stars = 2;
            else if (finalStats.score >= thresholds[0]) stars = 1;

            if (stars >= 1) {
                completeStage(category, section, groupId, stageId, stars, finalStats.score);
            } else {
                failStage(category, section, groupId, stageId);
            }
        } else {
            if (!success) {
                failStage(category, section, groupId, stageId);
            } else {
                let stars = 0;
                const timeThreshold = maxTime >= 30 ? 15 : maxTime / 2;

                if (success) stars += 1;
                if (finalStats.lives === maxLives) stars += 1;
                if (finalStats.timeLeft >= timeThreshold) stars += 1;

                completeStage(category, section, groupId, stageId, stars, finalStats.score);
            }
        }
    }, [isEndless, thresholds, category, section, groupId, stageId, maxLives, maxTime, failStage, completeStage]);

    useEffect(() => {
        if (gameState === 'ready') {
            const t1 = setTimeout(() => {
                setIsClosingOverlay(true);
            }, 1100);
            const t2 = setTimeout(() => {
                setGameState('playing');
                setIsClosingOverlay(false);
            }, 1500);
            return () => { clearTimeout(t1); clearTimeout(t2); };
        }

        if (gameState !== 'playing' || isPaused) return;

        const timer = setInterval(() => {
            const { score: curScore, lives: curLives, timeLeft: curTime } = latestStatsRef.current;
            if (curLives <= 0 || (!isEndless && curScore >= targetScore)) {
                clearInterval(timer);
                return;
            }
            const nextTime = Math.max(0, curTime - 1);
            setTimeLeft(nextTime);
            if (nextTime <= 0) {
                clearInterval(timer);
                finishGame(false, { score: curScore, lives: curLives, timeLeft: 0 });
            }
        }, 1000);

        return () => clearInterval(timer);
    }, [gameState, isPaused, isEndless, targetScore, finishGame]);

    const handleCorrect = useCallback(() => {
        if (gameState !== 'playing' || lives <= 0) return;
        if (!isEndless && score >= targetScore) return;
        const nextScore = score + 1;
        setScore(nextScore);

        if (!isEndless && nextScore >= targetScore) {
            finishGame(true, { score: nextScore, lives, timeLeft });
            return;
        }

        if (isEndless && bonusTime?.everyAnswers && nextScore % bonusTime.everyAnswers === 0) {
            triggerBonusTime(bonusTime.addSeconds);
        }
    }, [gameState, score, lives, timeLeft, targetScore, isEndless, bonusTime, triggerBonusTime, finishGame]);

    const handleWrong = useCallback(() => {
        if (gameState !== 'playing' || lives <= 0) return;
        if (!isEndless && score >= targetScore) return;
        const nextLives = Math.max(0, lives - 1);
        setLives(nextLives);
        if (nextLives <= 0) {
            finishGame(false, { score, lives: 0, timeLeft });
        }
    }, [gameState, score, lives, timeLeft, isEndless, targetScore, finishGame]);


    const handleFinishedClose = () => {
        setIsClosingOverlay(true);
        setTimeout(() => {
            onClose();
        }, 220);
    };

    const handleFinishedReload = () => {
        // Reset all state instantly
        setTimeLeft(maxTime);
        setLives(maxLives);
        setScore(0);
        setIsPaused(false);
        setHasPaused(false);
        setGameState('ready');
        setIsClosingOverlay(false);
        setResetKey(prev => prev + 1);
    };



    return (
        <div 
            className="h-[100dvh] min-h-screen p-3 sm:p-6 font-sans flex flex-col items-center justify-between relative overflow-hidden"
            style={{
                background: 'transparent',
                color: activeRoom.fontColor,
                '--theme-plate-bg': activeRoom.plateBg,
                '--theme-plate-border': activeRoom.plateBorder,
                '--theme-font-color': activeRoom.fontColor,
                '--theme-star-color': activeRoom.starColor,
                '--theme-petal-bg': activeRoom.petalBg,
                '--theme-petal-light-bg': activeRoom.petalLightBg,
                '--theme-letter-highlight': activeRoom.letterHighlight,
            } as React.CSSProperties}
        >
            
            {/* TOP HUD */}
            <div className="w-full relative flex flex-col items-center pt-3 sm:pt-6 md:pt-8">
                {/* Pause Button */}
                <button 
                    onClick={() => {
                        if (!hasPaused) {
                            setIsPaused(true);
                            setHasPaused(true);
                        }
                    }}
                    disabled={hasPaused}
                    className={`absolute top-2 right-2 sm:top-6 sm:right-6 md:top-8 md:right-12 transition-opacity flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 ${hasPaused ? 'opacity-50 cursor-not-allowed' : 'hover:opacity-70'}`}
                    style={{ color: activeRoom.fontColor }}
                >
                    <Pause className="w-6 h-6 sm:w-8 sm:h-8 md:w-9 md:h-9" fill="currentColor" strokeWidth={0} />
                    {hasPaused && (
                        <Ban className="w-8 h-8 sm:w-10 sm:h-10 md:w-11 md:h-11 absolute text-red-500" strokeWidth={4} />
                    )}
                </button>
                
                {/* Hearts */}
                <div className="flex space-x-1.5 sm:space-x-2 mb-1 sm:mb-2">
                    {[...Array(maxLives)].map((_, i) => (
                        <Heart 
                            key={i} 
                            className={`w-6 h-6 sm:w-8 sm:h-8 ${i < lives ? 'fill-red-600 text-red-600' : 'text-red-200/50'}`} 
                        />
                    ))}
                </div>
                
                {/* Center Value: Score in Endless Mode, Timer in Standard Mode */}
                {isEndless ? (
                    <div 
                        className="font-outfit text-3xl sm:text-4xl md:text-[44px] leading-none"
                        style={{ color: activeRoom.fontColor }}
                    >
                        {score}
                    </div>
                ) : (
                    <div 
                        className="font-outfit text-3xl sm:text-4xl md:text-[44px] leading-none"
                        style={{ color: activeRoom.fontColor }}
                    >
                        {timeLeft}
                    </div>
                )}
                
                {/* Progress Bar Container */}
                <div className="w-full max-w-[280px] sm:max-w-[340px] md:max-w-[400px] mt-2.5 sm:mt-4 relative px-2 sm:px-0">
                    <div className="w-full h-2.5 sm:h-3 bg-black/10 rounded-full overflow-hidden relative">
                        <div 
                            className={`h-full rounded-full transition-all duration-300 ease-out ${
                                isEndless && timeLeft <= 10 ? 'bg-red-500 animate-pulse' : ''
                            }`}
                            style={{ 
                                width: isEndless
                                    ? `${Math.min(100, Math.max(0, (timeLeft / maxTime) * 100))}%`
                                    : `${Math.min(100, (score / targetScore) * 100)}%`,
                                backgroundColor: isEndless && timeLeft <= 10 ? undefined : activeRoom.fontColor,
                            }}
                        />
                    </div>

                    {/* ENDLESS HUD: Clock-like timer with seconds under progress bar on the right */}
                    {isEndless && (
                        <div 
                            className="flex items-center justify-end mt-1.5 font-outfit text-sm font-semibold tracking-wide"
                            style={{ color: activeRoom.fontColor }}
                        >
                            <Clock size={16} className={`mr-1.5 ${timeLeft <= 10 ? 'text-red-500 animate-bounce' : 'opacity-80'}`} />
                            <span className={timeLeft <= 10 ? 'text-red-500 font-bold' : 'opacity-90'}>
                                {timeLeft}s
                            </span>
                        </div>
                    )}

                    {/* Floating Bonus Time Notification */}
                    {bonusNotification && (
                        <div 
                            key={bonusNotification.id}
                            className="absolute -top-7 right-0 text-emerald-600 font-outfit font-black text-xl animate-bounce drop-shadow-sm pointer-events-none"
                        >
                            {bonusNotification.text}
                        </div>
                    )}
                </div>
            </div>

            {/* Game Content */}
            <div key={resetKey} className="w-full max-w-6xl 2xl:max-w-7xl pt-2 sm:pt-4 pb-1 sm:pb-6 flex-1 flex flex-col items-center justify-center relative min-h-0">
                {children({ 
                    onCorrect: handleCorrect, 
                    onWrong: handleWrong, 
                    isSansSerif, 
                    onToggleSansSerif,
                    isActive: gameState === 'playing' && !isPaused,
                    addBonusTime: triggerBonusTime,
                })}
            </div>

            {/* PAUSE MODAL */}
            {isPaused && (
                <PauseOverlay 
                    onContinue={() => setIsPaused(false)}
                    onRestart={handleFinishedReload}
                    onReturnToMenu={() => {
                        onClose();
                    }}
                />
            )}

            {/* OVERLAYS */}
            {gameState === 'ready' && (
                <CountdownOverlay isClosing={isClosingOverlay} />
            )}

            {gameState === 'finished' && (
                <PostGameOverlay
                    score={score}
                    targetScore={targetScore}
                    lives={lives}
                    maxLives={maxLives}
                    timeLeft={timeLeft}
                    maxTime={maxTime}
                    currentPetals={currentPetals}
                    highestPetals={stageHighestPetals}
                    isClosing={isClosingOverlay}
                    onClose={handleFinishedClose}
                    onReload={handleFinishedReload}
                    rulesPreset={rulesPreset || (isEndless ? 'endless' : 'standard')}
                    starThresholds={thresholds}
                />
            )}
        </div>
    );
};

export default DrillEngine;
