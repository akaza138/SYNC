'use client';

import { useGLTF, useAnimations } from '@react-three/drei';
import { useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';

const MODEL_URL = 'https://s3-us-west-2.amazonaws.com/s.cdpn.io/1376484/stacy_lightweight.glb';

interface SignModelProps {
    tokens: string[];
    playSpeed: number;
    onTokenFinished: (index: number) => void;
    /**
     * Optional hex color string to tint the character model.
     * Example: "#ff0000" for red.
     */
    color?: string;
}

/** Length of the shared prefix of two token lists. */
const commonPrefixLength = (a: string[], b: string[]) => {
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    return i;
};

export default function SignModel({ tokens, playSpeed, onTokenFinished, color }: SignModelProps) {
    const { scene, animations } = useGLTF(MODEL_URL);
    const { actions, mixer } = useAnimations(animations, scene);

    const queue = useRef<string[]>([]);
    const currentIdx = useRef(-1);
    const isProcessing = useRef(false);
    const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

    // Keep the latest props in refs so timer callbacks never see stale values
    const playSpeedRef = useRef(playSpeed);
    const onTokenFinishedRef = useRef(onTokenFinished);
    useEffect(() => {
        playSpeedRef.current = playSpeed;
        onTokenFinishedRef.current = onTokenFinished;
    }, [playSpeed, onTokenFinished]);

    useEffect(() => {
        if (process.env.NODE_ENV !== 'production' && animations.length > 0) {
            console.log('[SignModel] Stacy Animations:', animations.map(a => a.name));
        }
        // Apply optional color tint to all mesh materials
        if (color && scene) {
            const threeColor = new THREE.Color(color);
            scene.traverse((obj) => {
                if ((obj as THREE.Mesh).material) {
                    const material = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
                    material.color = threeColor;
                    material.needsUpdate = true;
                }
            });
        }
    }, [animations, color, scene]);

    const schedule = useCallback((fn: () => void, ms: number) => {
        timers.current.push(setTimeout(fn, ms));
    }, []);

    const clearTimers = useCallback(() => {
        timers.current.forEach(clearTimeout);
        timers.current = [];
    }, []);

    const pickAnimation = useCallback((token: string) => {
        const byName = (part: string) => animations.find(a => a.name.toLowerCase().includes(part))?.name;
        const upper = token.toUpperCase().replace(/-/g, '_');

        if (upper === 'HELLO' || upper === 'HI') return byName('wave') || 'wave';
        if (upper === 'ME' || upper === 'YOU' || upper === 'NAME') return byName('pockets') || 'pockets';
        if (upper === 'GOOD' || upper === 'THANK_YOU') return byName('shrug') || 'shrug';
        if (upper === 'GO' || upper === 'WALK' || upper === 'COLLEGE') return byName('walk') || 'walk';

        const exact = animations.find(a => a.name.toLowerCase() === token.toLowerCase());
        if (exact) return exact.name;
        return animations.find(a => !a.name.toLowerCase().includes('idle'))?.name || 'idle';
    }, [animations]);

    const playIdle = useCallback(() => {
        const idle = actions['idle'] || actions['Idle'];
        if (idle) idle.reset().fadeIn(0.5).play();
    }, [actions]);

    // Self-referencing step function, stored in a ref so timers always call the latest version
    const processNextRef = useRef<() => void>(() => {});
    useEffect(() => {
        processNextRef.current = () => {
            const nextIdx = currentIdx.current + 1;

            if (nextIdx >= queue.current.length) {
                isProcessing.current = false;
                playIdle();
                return;
            }

            isProcessing.current = true;
            const token = queue.current[nextIdx];
            currentIdx.current = nextIdx;
            onTokenFinishedRef.current(nextIdx);

            // Skip single alphabet letters — handled by 2D overlay in Dashboard
            if (token.length === 1 && /[A-Z]/i.test(token)) {
                schedule(() => processNextRef.current(), 50);
                return;
            }

            const animName = pickAnimation(token);
            const action = actions[animName] || actions['idle'] || actions[Object.keys(actions)[0]!];

            if (!action) {
                schedule(() => processNextRef.current(), 500);
                return;
            }

            const speed = playSpeedRef.current;
            mixer.stopAllAction();
            action.reset()
                .fadeIn(0.2)
                .setEffectiveTimeScale(speed)
                .setLoop(THREE.LoopOnce, 1)
                .play();

            const duration = (action.getClip().duration / speed) * 1000;
            schedule(() => {
                action.fadeOut(0.2);
                schedule(() => processNextRef.current(), 200);
            }, duration);
        };
    }, [actions, mixer, pickAnimation, playIdle, schedule]);

    // Sync the queue with incoming tokens. Tokens can be appended (new speech),
    // replaced (AI gloss arriving after the local fallback) or cleared (reset).
    useEffect(() => {
        if (tokens.length === 0) {
            clearTimers();
            queue.current = [];
            currentIdx.current = -1;
            if (isProcessing.current) {
                isProcessing.current = false;
                mixer.stopAllAction();
                playIdle();
            }
            return;
        }

        const common = commonPrefixLength(queue.current, tokens);
        queue.current = [...tokens];

        // If tokens we already played (or are playing) changed, continue from the first changed one
        if (currentIdx.current >= common) {
            currentIdx.current = common - 1;
        }

        if (!isProcessing.current) processNextRef.current();
    }, [tokens, clearTimers, mixer, playIdle]);

    useEffect(() => clearTimers, [clearTimers]);

    return (
        <group position={[0, -2, 0]} scale={2.5}>
            <primitive object={scene} />
        </group>
    );
}

useGLTF.preload(MODEL_URL);
