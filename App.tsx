import React, { useState, useEffect } from 'react';
import { generateLevel, createDefaultLevel } from './services/geminiService';
import { PhaserGame } from './components/PhaserGame';
import { LevelConfig, GameState } from './types';
import { Sparkles, BrainCircuit, Play, Menu, X } from 'lucide-react';

export default function App() {
  const [levelConfig, setLevelConfig] = useState<LevelConfig | null>(null);
  const [showMenu, setShowMenu] = useState(true);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  
  // We only track Game Over / Win state in React to show the end screen overlay
  const [endGameState, setEndGameState] = useState<{gameOver: boolean, victory: boolean, score: number} | null>(null);

  useEffect(() => {
    // Initial load
    setLevelConfig(createDefaultLevel());
  }, []);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setLoading(true);
    try {
      const config = await generateLevel(prompt);
      setLevelConfig(config);
      setShowMenu(false); // Close menu on start
      setEndGameState(null);
    } catch (e) {
      alert("AI Generation failed. Check API Key.");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickPlay = () => {
      setLevelConfig(createDefaultLevel());
      setShowMenu(false);
      setEndGameState(null);
  };

  const handleGameStateChange = (state: GameState) => {
    if (state.gameOver || state.victory) {
        setEndGameState({
            gameOver: true,
            victory: state.victory,
            score: state.score
        });
    }
  };

  return (
    <div className="w-full h-full relative bg-slate-900 overflow-hidden">
      
      {/* Game Canvas Layer */}
      <div className="absolute inset-0 z-0">
         {levelConfig && (
            <PhaserGame 
              levelConfig={levelConfig} 
              onGameStateChange={handleGameStateChange} 
            />
          )}
      </div>

      {/* Floating Menu Button (Top Right) */}
      <button 
        onClick={() => setShowMenu(true)}
        className="absolute top-4 right-4 z-10 p-2 bg-slate-800/80 backdrop-blur rounded-full text-white border border-slate-600 shadow-lg active:scale-90 transition-transform"
      >
        <Menu size={24} />
      </button>

      {/* Main Menu / AI Overlay */}
      {showMenu && (
        <div className="absolute inset-0 z-20 bg-slate-900/90 backdrop-blur-md flex flex-col items-center justify-center p-6 animate-in fade-in duration-200">
           <button 
             onClick={() => setShowMenu(false)}
             className="absolute top-4 right-4 text-slate-400 hover:text-white"
           >
             <X size={32} />
           </button>

           <h1 className="text-4xl font-black bg-gradient-to-r from-pink-500 to-violet-500 bg-clip-text text-transparent mb-8 tracking-tight">
             Gemini Crush
           </h1>

           <div className="w-full max-w-sm space-y-6">
              
              {/* Quick Play */}
              <button 
                onClick={handleQuickPlay}
                className="w-full py-4 bg-gradient-to-r from-blue-600 to-cyan-600 rounded-xl font-bold text-white shadow-lg active:scale-95 transition-all flex items-center justify-center gap-3 text-lg"
              >
                <Play size={24} fill="currentColor" />
                Quick Play
              </button>

              <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-slate-700"></div>
                <span className="flex-shrink mx-4 text-slate-500 text-sm">OR CREATE WITH AI</span>
                <div className="flex-grow border-t border-slate-700"></div>
              </div>

              {/* AI Section */}
              <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 shadow-xl">
                 <label className="text-sm font-semibold text-pink-400 flex items-center gap-2 mb-2">
                    <BrainCircuit size={16} />
                    Describe your Level
                 </label>
                 <textarea
                    className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:ring-2 focus:ring-pink-500 outline-none resize-none h-24 mb-4"
                    placeholder="e.g. 'A donut shape with only blue and yellow candies'"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                 />
                 <button 
                    onClick={handleGenerate}
                    disabled={loading || !prompt}
                    className="w-full py-3 bg-pink-600 hover:bg-pink-500 rounded-lg font-bold text-white shadow-lg active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                 >
                    {loading ? "Generating..." : (
                        <>
                           <Sparkles size={18} />
                           Generate Level
                        </>
                    )}
                 </button>
              </div>
           </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {endGameState && !showMenu && (
        <div className="absolute inset-0 z-30 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-6 animate-in zoom-in-95 duration-300">
           <div className="text-7xl mb-4 animate-bounce">
              {endGameState.victory ? '🏆' : '💔'}
           </div>
           <h2 className={`text-4xl font-black mb-2 ${endGameState.victory ? 'text-yellow-400' : 'text-red-500'}`}>
              {endGameState.victory ? 'AWESOME!' : 'GAME OVER'}
           </h2>
           <p className="text-slate-300 text-xl mb-8">
              Final Score: <span className="text-white font-bold">{endGameState.score}</span>
           </p>

           <div className="flex flex-col gap-3 w-full max-w-xs">
               <button 
                  onClick={() => {
                      // Restart current config
                      setEndGameState(null);
                      const current = levelConfig;
                      setLevelConfig(null);
                      setTimeout(() => setLevelConfig(current), 50);
                  }}
                  className="w-full py-3 bg-white text-slate-900 rounded-full font-bold text-lg hover:scale-105 transition-transform"
               >
                  Try Again
               </button>
               <button 
                  onClick={() => {
                      setEndGameState(null);
                      setShowMenu(true);
                  }}
                  className="w-full py-3 bg-slate-700 text-white rounded-full font-bold text-lg hover:bg-slate-600 transition-colors"
               >
                  Main Menu
               </button>
           </div>
        </div>
      )}

    </div>
  );
}