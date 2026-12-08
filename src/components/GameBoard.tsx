import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { Game, QuestionRound, Team } from '../types';
import { playDing, playBuzz, playWin, playFaceoffBuzzer } from '../utils/audio';
import {
  subscribeToSync,
  broadcastMessage,
  loadActiveState,
  saveActiveState,
  type ActiveGameSyncState
} from '../utils/sync';
import { RefreshCw, ChevronLeft, ChevronRight, Award, ArrowLeft, ExternalLink, Sliders } from 'lucide-react';

interface GameBoardProps {
  game: Game;
  onBack: () => void;
  onOpenHostRemote?: () => void;
}

export const GameBoard: React.FC<GameBoardProps> = ({ game, onBack, onOpenHostRemote }) => {
  const initialSaved = useRef(loadActiveState(game.id));

  const [currentRoundIdx, setCurrentRoundIdx] = useState<number>(
    initialSaved.current?.currentRoundIdx ?? 0
  );
  const [roundScore, setRoundScore] = useState<number>(
    initialSaved.current?.roundScore ?? 0
  );
  const [strikes, setStrikes] = useState<number>(
    initialSaved.current?.strikes ?? 0
  );
  const [showStrikeOverlay, setShowStrikeOverlay] = useState(false);
  const [strikeOverlayCount, setStrikeOverlayCount] = useState(0);
  const [shakeScreen, setShakeScreen] = useState(false);
  const [guess, setGuess] = useState('');

  // Teams State
  const [teamA, setTeamA] = useState<Team>({
    name: initialSaved.current?.teamAName ?? 'TEAM 1',
    score: (initialSaved.current?.teamAScore === 66 ? 0 : initialSaved.current?.teamAScore) ?? 0
  });
  const [teamB, setTeamB] = useState<Team>({
    name: initialSaved.current?.teamBName ?? 'TEAM 2',
    score: (initialSaved.current?.teamBScore === 100 ? 0 : initialSaved.current?.teamBScore) ?? 0
  });

  // Active question rounds
  const [rounds, setRounds] = useState<QuestionRound[]>(() => {
    if (!game || !game.rounds) return [];
    const saved = initialSaved.current;
    return game.rounds.map((r, rIdx) => ({
      ...r,
      answers: r.answers.map((a, aIdx) => ({
        ...a,
        revealed: Boolean(saved?.revealedByRound?.[rIdx]?.[aIdx])
      }))
    }));
  });

  const inputRef = useRef<HTMLInputElement>(null);

  // Helper to construct active state
  const buildActiveState = useCallback((): ActiveGameSyncState => {
    const revealedMap: Record<number, boolean[]> = {};
    rounds.forEach((r, rIdx) => {
      revealedMap[rIdx] = r.answers.map((a) => a.revealed);
    });
    return {
      gameId: game.id,
      currentRoundIdx,
      revealedByRound: revealedMap,
      teamAScore: teamA.score,
      teamBScore: teamB.score,
      teamAName: teamA.name,
      teamBName: teamB.name,
      roundScore,
      strikes,
      timestamp: Date.now()
    };
  }, [game.id, currentRoundIdx, rounds, teamA, teamB, roundScore, strikes]);

  const activeStateRef = useRef<ActiveGameSyncState>(buildActiveState());
  useEffect(() => {
    activeStateRef.current = buildActiveState();
    if (rounds.length > 0) {
      saveActiveState(activeStateRef.current);
    }
  }, [buildActiveState, rounds.length]);

  // Subscribe to real-time events from the Host Remote & handshake
  useEffect(() => {
    // Request state from active Host if already open
    broadcastMessage({ type: 'REQUEST_STATE', gameId: game.id });

    const unsubscribe = subscribeToSync((msg) => {
      if (msg.type === 'REQUEST_STATE') {
        // Host requested state -> reply with our full live state
        broadcastMessage({
          type: 'FULL_STATE',
          state: activeStateRef.current
        });
      } else if (msg.type === 'FULL_STATE') {
        if (msg.state.gameId === game.id) {
          setCurrentRoundIdx(msg.state.currentRoundIdx);
          setRoundScore(msg.state.roundScore);
          setStrikes(msg.state.strikes);
          setTeamA({ name: msg.state.teamAName, score: msg.state.teamAScore });
          setTeamB({ name: msg.state.teamBName, score: msg.state.teamBScore });
          setRounds((prev) => {
            return prev.map((r, rIdx) => ({
              ...r,
              answers: r.answers.map((a, aIdx) => ({
                ...a,
                revealed: Boolean(msg.state.revealedByRound?.[rIdx]?.[aIdx])
              }))
            }));
          });
        }
      } else if (msg.type === 'REVEAL_ANSWER') {
        setCurrentRoundIdx(msg.roundIdx);
        setRounds((prevRounds) => {
          if (!prevRounds[msg.roundIdx]) return prevRounds;
          const updated = [...prevRounds];
          if (updated[msg.roundIdx].answers[msg.answerIdx]) {
            if (!updated[msg.roundIdx].answers[msg.answerIdx].revealed) {
              playDing();
            }
            updated[msg.roundIdx].answers[msg.answerIdx].revealed = true;
          }
          return updated;
        });
      } else if (msg.type === 'HIDE_ANSWER') {
        setCurrentRoundIdx(msg.roundIdx);
        setRounds((prevRounds) => {
          if (!prevRounds[msg.roundIdx]) return prevRounds;
          const updated = [...prevRounds];
          if (updated[msg.roundIdx].answers[msg.answerIdx]) {
            updated[msg.roundIdx].answers[msg.answerIdx].revealed = false;
          }
          return updated;
        });
      } else if (msg.type === 'TRIGGER_STRIKE') {
        const count = Math.min(msg.count, 3);
        setStrikes(count);
        setShakeScreen(true);
        setTimeout(() => setShakeScreen(false), 600);
        setStrikeOverlayCount(count);
        setShowStrikeOverlay(true);
        setTimeout(() => setShowStrikeOverlay(false), 1200);
      } else if (msg.type === 'RESET_STRIKES') {
        setStrikes(0);
      } else if (msg.type === 'UPDATE_SCORES') {
        setTeamA((prev) => ({ ...prev, score: msg.teamAScore }));
        setTeamB((prev) => ({ ...prev, score: msg.teamBScore }));
        setRoundScore(msg.roundScore);
      } else if (msg.type === 'UPDATE_TEAM_NAMES') {
        setTeamA((prev) => ({ ...prev, name: msg.teamAName }));
        setTeamB((prev) => ({ ...prev, name: msg.teamBName }));
      } else if (msg.type === 'CHANGE_ROUND') {
        setCurrentRoundIdx(msg.roundIdx);
        setStrikes(0);
      } else if (msg.type === 'RESET_ROUND') {
        setRounds((prev) => {
          if (!prev[msg.roundIdx]) return prev;
          const updated = [...prev];
          updated[msg.roundIdx].answers.forEach((a) => {
            a.revealed = false;
          });
          return updated;
        });
        setRoundScore(0);
        setStrikes(0);
      } else if (msg.type === 'PLAY_SFX') {
        if (msg.sfx === 'ding') playDing();
        else if (msg.sfx === 'buzz') playBuzz();
        else if (msg.sfx === 'faceoff') playFaceoffBuzzer();
        else if (msg.sfx === 'win') playWin();
      }
    });

    return unsubscribe;
  }, [game.id]);

  const currentRound = rounds[currentRoundIdx];

  // Fuzzy matching check for player guess
  const normalizeStr = (str: string): string => {
    return str
      .toLowerCase()
      .trim()
      .replace(/[.,/#!$%^&*;:{}=\-_`~()?'"]/g, '')
      .replace(/\s+/g, ' ');
  };

  const checkGuessMatch = (playerGuess: string, answerText: string): boolean => {
    const g = normalizeStr(playerGuess);
    const a = normalizeStr(answerText);
    if (!g || !a) return false;
    if (g === a) return true;
    if (g + 's' === a || g + 'es' === a || a + 's' === g || a + 'es' === g) return true;
    if (g.length >= 4 && (a.includes(g) || g.includes(a))) return true;

    const gWords = g.split(' ');
    const aWords = a.split(' ');
    if (gWords.length === 1 && gWords[0].length >= 4) {
      if (aWords.includes(gWords[0])) return true;
    }
    return false;
  };

  // Handle Guess Submission
  const handleGuessSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentRound || !guess.trim()) return;

    const trimmedGuess = guess.trim();
    let matchedIdx = -1;

    for (let i = 0; i < currentRound.answers.length; i++) {
      const ans = currentRound.answers[i];
      if (!ans.revealed && checkGuessMatch(trimmedGuess, ans.text)) {
        matchedIdx = i;
        break;
      }
    }

    if (matchedIdx !== -1) {
      revealAnswer(matchedIdx);
      setGuess('');
    } else {
      triggerStrike();
      setGuess('');
    }

    setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
  };

  // Reveal Answer by Index
  const revealAnswer = (index: number) => {
    if (!currentRound) return;
    const ans = currentRound.answers[index];
    if (!ans || ans.revealed) return;

    const updatedRounds = [...rounds];
    updatedRounds[currentRoundIdx].answers[index].revealed = true;
    setRounds(updatedRounds);

    playDing();
    const newScore = roundScore + ans.points;
    setRoundScore(newScore);

    broadcastMessage({ type: 'REVEAL_ANSWER', roundIdx: currentRoundIdx, answerIdx: index });
    broadcastMessage({
      type: 'UPDATE_SCORES',
      teamAScore: teamA.score,
      teamBScore: teamB.score,
      roundScore: newScore
    });

    const allRevealed = updatedRounds[currentRoundIdx].answers.every((a) => a.revealed);
    if (allRevealed) {
      setTimeout(() => {
        playWin();
        broadcastMessage({ type: 'PLAY_SFX', sfx: 'win' });
      }, 700);
    }
  };

  // Trigger Strike
  const triggerStrike = () => {
    const nextStrikes = strikes + 1;
    const count = Math.min(nextStrikes, 3);
    setStrikes(count);
    playBuzz();

    setShakeScreen(true);
    setTimeout(() => setShakeScreen(false), 600);

    setStrikeOverlayCount(count);
    setShowStrikeOverlay(true);
    setTimeout(() => setShowStrikeOverlay(false), 1200);

    broadcastMessage({ type: 'TRIGGER_STRIKE', count });
    broadcastMessage({ type: 'PLAY_SFX', sfx: 'buzz' });
  };

  const handleResetStrikes = () => {
    setStrikes(0);
    broadcastMessage({ type: 'RESET_STRIKES' });
  };

  const handleAwardPoints = (team: 'A' | 'B') => {
    let newA = teamA.score;
    let newB = teamB.score;

    if (team === 'A') {
      newA += roundScore;
      setTeamA((prev) => ({ ...prev, score: newA }));
    } else {
      newB += roundScore;
      setTeamB((prev) => ({ ...prev, score: newB }));
    }
    setRoundScore(0);
    playWin();

    broadcastMessage({
      type: 'UPDATE_SCORES',
      teamAScore: newA,
      teamBScore: newB,
      roundScore: 0
    });
    broadcastMessage({ type: 'PLAY_SFX', sfx: 'win' });
  };

  const handlePrevRound = () => {
    if (currentRoundIdx > 0) {
      const nextIdx = currentRoundIdx - 1;
      setCurrentRoundIdx(nextIdx);
      setStrikes(0);
      broadcastMessage({ type: 'CHANGE_ROUND', roundIdx: nextIdx });
    }
  };

  const handleNextRound = () => {
    if (currentRoundIdx < rounds.length - 1) {
      const nextIdx = currentRoundIdx + 1;
      setCurrentRoundIdx(nextIdx);
      setStrikes(0);
      broadcastMessage({ type: 'CHANGE_ROUND', roundIdx: nextIdx });
    }
  };

  const handleResetRound = () => {
    if (!currentRound) return;
    const updatedRounds = [...rounds];
    updatedRounds[currentRoundIdx].answers.forEach((a) => {
      a.revealed = false;
    });
    setRounds(updatedRounds);
    setRoundScore(0);
    setStrikes(0);
    broadcastMessage({ type: 'RESET_ROUND', roundIdx: currentRoundIdx });
    broadcastMessage({
      type: 'UPDATE_SCORES',
      teamAScore: teamA.score,
      teamBScore: teamB.score,
      roundScore: 0
    });
  };

  if (!currentRound) {
    return (
      <div className="text-center py-24 text-slate-300 font-sans">
        <h2 className="text-2xl font-bold">Loading Family Feud Studio...</h2>
      </div>
    );
  }

  // Always show exactly 10 slots (5 rows × 2 columns)
  const TOTAL_SLOTS = 10;
  const halfLength = TOTAL_SLOTS / 2; // 5

  const leftSlots = Array.from({ length: halfLength }, (_, i) => {
    return currentRound.answers[i] || null;
  });

  const rightSlots = Array.from({ length: halfLength }, (_, i) => {
    return currentRound.answers[halfLength + i] || null;
  });

  return (
    <div className={`studio-stage-viewport select-none ${shakeScreen ? 'shake-screen' : ''}`}>
      {/* Studio Lighting Columns */}
      <div className="studio-light-column-left" />
      <div className="studio-light-column-right" />

      {/* Studio Backdrop Light Beams */}
      <div className="studio-backdrop-panels">
        <div className="studio-panel-column" />
        <div className="studio-panel-column" />
        <div className="studio-panel-column" />
        <div className="studio-panel-column" />
      </div>

      {/* Top Broadcast Control Bar */}
      <div className="broadcast-top-bar">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="broadcast-exit-btn">
            <ArrowLeft size={16} /> Exit Studio
          </button>
          
          <div className="sync-live-badge hidden sm:flex">
            <span className="live-dot" />
            <span>LIVE SYNC ACTIVE</span>
          </div>
        </div>

        <div className="broadcast-title-center">
          <span className="broadcast-deck-name">{game.name}</span>
          <span className="broadcast-round-num">ROUND {currentRoundIdx + 1} OF {rounds.length}</span>
        </div>

        <div className="broadcast-right-actions">
          {onOpenHostRemote && (
            <button
              onClick={onOpenHostRemote}
              className="broadcast-host-btn"
              title="Open the private host screen on another window or tab"
            >
              <Sliders size={14} />
              <span>Host Remote (Private Screen)</span>
              <ExternalLink size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Steve Harvey Question Prompter Banner */}
      <div className="stage-question-container">
        <div className="question-prompter">
          <span className="question-prompter-label">SURVEY QUESTION</span>
          <h2 className="question-prompter-text">
            "{currentRound.question}"
          </h2>
        </div>
      </div>

      {/* Main Studio Stage Scene */}
      <div className="stage-scene-container">
        <div className="stage-grid">
          
          {/* ========================================================
              CENTER STAGE: THE ICONIC OVAL GAME BOARD
              ======================================================== */}
          <div className="oval-board-column">
            
            <div className="oval-board-wrapper">
              
              {/* ATTACHED TOP BANK SCORE */}
              <div className="feud-bank-top">
                <div className="feud-score-bezel">
                  <div className="feud-score-screen top-bank-screen">
                    {roundScore}
                  </div>
                </div>
              </div>

              {/* THE GIANT OVAL HOUSING */}
              <div className="feud-oval-outer">
                
                {/* Lower Speaker Grille Texture */}
                <div className="feud-oval-grille" />

                {/* The Central Slats Board */}
                <div className="feud-board-display">
                  <div className="slats-grid-two-col">
                    
                    {/* Left Column Slats */}
                    <div className="slats-col">
                      {leftSlots.map((ans, idx) => {
                        const slotNumber = idx + 1;
                        const isRevealed = ans?.revealed ?? false;

                        return (
                          <div
                            key={ans ? ans.id : `empty-left-${idx}`}
                            className="feud-slat-container"
                          >
                            <div className={`feud-slat ${isRevealed ? 'revealed' : ''}`}>
                              {/* Unrevealed Slat Front */}
                              <div className="feud-slat-front">
                                <div className="feud-slat-badge">
                                  {slotNumber}
                                </div>
                              </div>

                              {/* Revealed Slat Back */}
                              <div className="feud-slat-back">
                                <span className="feud-slat-text">
                                  {ans ? ans.text : ''}
                                </span>
                                <span className="feud-slat-points">
                                  {ans ? ans.points : 0}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Right Column Slats */}
                    <div className="slats-col">
                      {rightSlots.map((ans, idx) => {
                        const globalIndex = halfLength + idx;
                        const slotNumber = globalIndex + 1;
                        const isRevealed = ans?.revealed ?? false;

                        return (
                          <div
                            key={ans ? ans.id : `empty-right-${idx}`}
                            className="feud-slat-container"
                          >
                            <div className={`feud-slat ${isRevealed ? 'revealed' : ''}`}>
                              {/* Unrevealed Slat Front */}
                              <div className="feud-slat-front">
                                <div className="feud-slat-badge">
                                  {slotNumber}
                                </div>
                              </div>

                              {/* Revealed Slat Back */}
                              <div className="feud-slat-back">
                                <span className="feud-slat-text">
                                  {ans ? ans.text : ''}
                                </span>
                                <span className="feud-slat-points">
                                  {ans ? ans.points : 0}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                  </div>
                </div>

              </div>
            </div>

            {/* Center Face-Off Podiums */}
            <div className="faceoff-podiums-container">
              <div className="faceoff-podium">
                <div
                  onClick={() => {
                    playFaceoffBuzzer();
                    broadcastMessage({ type: 'PLAY_SFX', sfx: 'faceoff' });
                  }}
                  className="faceoff-buzzer-btn"
                  title="Team 1 Face-off Buzzer"
                />
                <div className="faceoff-podium-grille" />
                <span className="faceoff-label">BUZZER 1</span>
              </div>

              <div className="faceoff-podium">
                <div
                  onClick={() => {
                    playFaceoffBuzzer();
                    broadcastMessage({ type: 'PLAY_SFX', sfx: 'faceoff' });
                  }}
                  className="faceoff-buzzer-btn"
                  title="Team 2 Face-off Buzzer"
                />
                <div className="faceoff-podium-grille" />
                <span className="faceoff-label">BUZZER 2</span>
              </div>
            </div>

          </div>



        </div>
      </div>

      {/* ========================================================
          REFLECTIVE GLOSS STAGE FLOOR & LOGO EMBLEM
          ======================================================== */}
      <div className="stage-floor-reflection">
        <div className="floor-stage-rings" />
        <div className="floor-stage-wedge" />

        {/* Central Floor CineFeud Logo Emblem */}
        <div className="floor-logo-container">
          <div className="floor-logo-oval">
            <div className="floor-logo-text">
              <span style={{ fontSize: '0.45em', display: 'block', letterSpacing: '0.15em', fontFamily: "'Cinzel', serif", opacity: 0.85 }}>VITSION'S</span>
              CINEFEUD
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================
          CONTESTANT INPUT BAR & QUICK STRIKES (Single-screen mode)
          ======================================================== */}
      <div className="audience-controls-strip">
        <div className="audience-controls-card">
          <div className="audience-controls-row">
            
            {/* Typing Guess Input Bar */}
            <form onSubmit={handleGuessSubmit} className="audience-input-form">
              <input
                ref={inputRef}
                type="text"
                value={guess}
                onChange={(e) => setGuess(e.target.value)}
                placeholder="Type contestant answer..."
                className="audience-guess-input"
                autoFocus
              />
              <button
                type="submit"
                className="btn-primary audience-submit-btn"
              >
                SUBMIT GUESS
              </button>
            </form>

            {/* Strikes Indicators */}
            <div className="audience-strikes-group">
              <span className="audience-strikes-label">STRIKES:</span>
              <div className="flex gap-2">
                {[1, 2, 3].map((num) => (
                  <div
                    key={num}
                    onClick={() => {
                      if (num <= strikes) {
                        const newCount = num - 1;
                        setStrikes(newCount);
                        broadcastMessage({ type: 'TRIGGER_STRIKE', count: newCount });
                      } else {
                        setStrikes(num);
                        playBuzz();
                        broadcastMessage({ type: 'TRIGGER_STRIKE', count: num });
                      }
                    }}
                    className={`strike-box ${num <= strikes ? 'active' : 'empty'}`}
                    title={
                      num <= strikes
                        ? `Chance ${num}: Wasted (Click to clear)`
                        : `Chance ${num}: Available (Click to strike)`
                    }
                  >
                    X
                  </div>
                ))}
              </div>
              {strikes > 0 && (
                <button
                  onClick={handleResetStrikes}
                  className="reset-round-btn"
                  style={{ fontSize: '0.7rem', padding: '2px 6px' }}
                >
                  Clear
                </button>
              )}
            </div>

          </div>

          {/* Quick Round Navigation Bar */}
          <div className="audience-nav-bar">
            <button
              onClick={handlePrevRound}
              disabled={currentRoundIdx === 0}
              className={`nav-arrow-btn ${currentRoundIdx === 0 ? 'disabled' : ''}`}
            >
              <ChevronLeft size={14} /> PREV ROUND
            </button>

            <button
              onClick={handleResetRound}
              className="reset-round-btn"
            >
              <RefreshCw size={13} /> Reset Current Round
            </button>

            <button
              onClick={handleNextRound}
              disabled={currentRoundIdx === rounds.length - 1}
              className={`nav-arrow-btn ${currentRoundIdx === rounds.length - 1 ? 'disabled' : ''}`}
            >
              NEXT ROUND <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================
          FULL-SCREEN GIANT STRIKE POP-UP OVERLAY
          ======================================================== */}
      {showStrikeOverlay && (
        <div className="fixed inset-0 bg-black/85 flex flex-col items-center justify-center z-50">
          <div className="flex gap-6 md:gap-12 strike-pop select-none">
            {Array.from({ length: strikeOverlayCount }).map((_, idx) => (
              <span
                key={idx}
                className="text-[11rem] md:text-[16rem] lg:text-[20rem] font-black text-rose-600 drop-shadow-[0_0_60px_rgba(225,29,72,0.9)] font-sans line-height-none select-none"
              >
                X
              </span>
            ))}
          </div>
        </div>
      )}

    </div>
  );
};
