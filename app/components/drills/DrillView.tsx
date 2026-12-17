"use client";

import React, { useMemo } from 'react';
import SequenceDrill from './SequenceDrill';
import DrillEngine from './DrillEngine';
import TrueFalseDrill from './TrueFalseDrill';
import FindFillDrill from './FindFillDrill';
import FindFillMugenDrill from './FindFillMugenDrill';
import CheckTruthDrill from './CheckTruthDrill';
import FillTraceDrill from './FillTraceDrill';
import FlipItDrill from './FlipItDrill';
import QuickGlanceDrill from './QuickGlanceDrill';
import TheOtherOneDrill from './TheOtherOneDrill';
import WordbuilderDrill from './WordbuilderDrill';
import UnderGuidanceDrill from './UnderGuidanceDrill';
import TextbuilderDrill from './TextbuilderDrill';
import { getResolvedLevelById } from '../../utils/levelResolver';
import { SECTIONS_CONFIG } from '../../data/levels/index';
import { CharItem } from '../../types/kana';
import { DrillOptions } from '../../types/levels';

export interface DrillStageComponentProps extends DrillOptions {
    groupChars: CharItem[];
    targetScore?: number;
    onCorrect: () => void;
    onWrong: () => void;
    isSansSerif?: boolean;
    onToggleSansSerif?: () => void;
    isMulti?: boolean;
    isActive?: boolean;
    bonusSeconds?: number;
    addBonusTime?: (seconds?: number) => void;
}

interface DrillViewProps {
    category: 'hiragana' | 'katakana';
    groupId: string;
    stageId: string;
    mode: string;
    onClose: () => void;
    isSansSerif: boolean;
    onToggleSansSerif: () => void;
}

const DRILL_REGISTRY: Record<string, React.ComponentType<DrillStageComponentProps>> = {
    'true-false': TrueFalseDrill,
    'true-false-multi': TrueFalseDrill,
    'sequence': SequenceDrill,
    'sequence-2': SequenceDrill,
    'find-fill': FindFillDrill,
    'find-fill-mugen': FindFillMugenDrill,
    'check-truth': CheckTruthDrill,
    'fill-trace': FillTraceDrill,
    'flip-it': FlipItDrill,
    'quick-glance': QuickGlanceDrill,
    'the-other-one': TheOtherOneDrill,
    'wordbuilder': WordbuilderDrill,
    'under-guidance': UnderGuidanceDrill,
    'textbuilder': TextbuilderDrill,
};

export default function DrillView({ category, groupId, stageId, mode, onClose, isSansSerif, onToggleSansSerif }: DrillViewProps) {
    const level = useMemo(() => {
        return getResolvedLevelById(groupId, category);
    }, [groupId, category]);

    const stageConfig = useMemo(() => {
        return level?.gameModes.find(s => s.id === stageId);
    }, [level, stageId]);

    const section = useMemo(() => {
        for (const [secKey, secDef] of Object.entries(SECTIONS_CONFIG)) {
            if (secDef.groups.some(g => g.id === groupId)) return secKey;
        }
        return 'gojuon';
    }, [groupId]);

    if (!level) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#FDF0EB]">
                <p className="font-bold text-[#5C3A21]">Grup tidak ditemukan...</p>
            </div>
        );
    }

    const GameComponent = DRILL_REGISTRY[mode] || SequenceDrill;
    const targetScore = stageConfig?.scoreGoal ?? (mode === 'quick-glance' ? 20 : 10);
    const maxTime = stageConfig?.timer ?? 60;
    const drillOptions = stageConfig?.options || {};
    const isMulti = drillOptions.isMulti || mode === 'true-false-multi';

    return (
        <DrillEngine
            category={category}
            section={section}
            groupId={groupId}
            stageId={stageId}
            mode={mode}
            maxTime={maxTime}
            maxLives={drillOptions?.maxLives ?? 3}
            targetScore={targetScore}
            engineMode={stageConfig?.engineMode}
            bonusTime={stageConfig?.bonusTime}
            starThresholds={stageConfig?.starThresholds}
            rulesPreset={stageConfig?.rulesPreset}
            onClose={onClose}
            isSansSerif={isSansSerif}
            onToggleSansSerif={onToggleSansSerif}
        >
            {({ onCorrect, onWrong, isSansSerif, onToggleSansSerif, isActive, addBonusTime }) => (
                <GameComponent
                    key={`${category}-${groupId}-${stageId}`}
                    groupChars={level.chars} 
                    targetScore={targetScore}
                    onCorrect={onCorrect} 
                    onWrong={onWrong} 
                    isSansSerif={isSansSerif}
                    onToggleSansSerif={onToggleSansSerif}
                    isMulti={isMulti}
                    isActive={isActive}
                    bonusSeconds={stageConfig?.bonusTime?.addSeconds}
                    addBonusTime={addBonusTime}
                    {...drillOptions}
                />
            )}
        </DrillEngine>
    );
}
