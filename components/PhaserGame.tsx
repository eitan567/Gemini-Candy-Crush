import React, { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { MainScene } from '../game/scenes/MainScene';
import { LevelConfig, GameState } from '../types';

interface PhaserGameProps {
  levelConfig: LevelConfig;
  onGameStateChange: (state: GameState) => void;
}

export const PhaserGame: React.FC<PhaserGameProps> = ({ levelConfig, onGameStateChange }) => {
  const gameRef = useRef<Phaser.Game | null>(null);
  const parentEl = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!parentEl.current) return;

    if (gameRef.current) {
      // If config changes, restart the scene with new data
      const scene = gameRef.current.scene.getScene('MainScene') as MainScene;
      if (scene && scene.scene) {
        scene.scene.restart({ levelConfig });
      }
      return;
    }

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      parent: parentEl.current,
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: '#16213e',
      scene: [MainScene],
      physics: {
        default: 'arcade',
        arcade: {
          debug: false
        }
      },
      scale: {
        mode: Phaser.Scale.RESIZE, // Critical for mobile full screen
        autoCenter: Phaser.Scale.CENTER_BOTH
      },
      render: {
        pixelArt: false,
        antialias: true
      }
    };

    const game = new Phaser.Game(config);
    gameRef.current = game;

    // Hook into scene updates
    game.events.on('ready', () => {
        const scene = game.scene.getScene('MainScene') as MainScene;
        if (scene) {
          scene.onStateUpdate = (score, movesLeft, levelTarget, gameOver, victory) => {
              onGameStateChange({ score, movesLeft, levelTarget, gameOver, victory });
          };
          // Initial start
          if (scene.scene) {
             scene.scene.start('MainScene', { levelConfig });
          }
        }
    });

    return () => {
      game.destroy(true);
      gameRef.current = null;
    };
  }, [levelConfig, onGameStateChange]);

  return <div ref={parentEl} className="w-full h-full block" />;
};