import React, { useState, useEffect, useRef } from 'react';
import type { Game, QuestionRound, Team } from '../types';
import { playDing, playBuzz, playWin, playFaceoffBuzzer } from '../utils/audio';
import { subscribeToSync, broadcastMessage } from '../utils/sync';
import { RefreshCw, ChevronLeft, ChevronRight, Award, ArrowLeft, ExternalLink, Sliders } from 'lucide-react';

interface GameBoardProps {
  game: Game;
  onBack: () => void;
  onOpenHostRemote?: () => void;
}

export const GameBoard: React.FC<GameBoardProps> = ({ game, onBack, onOpenHostRemote }) => {
  const [currentRoundIdx, setCurrentRoundIdx] = useState(0);
  const [roundScore, setRoundScore] = useState(0);
  const [strikes, setStrikes] = useState(0);
  const [showStrikeOverlay, setShowStrikeOverlay] = useState(false);
  const [strikeOverlayCount, setStrikeOverlayCount] = useState(0);
  const [shakeScreen, setShakeScreen] = useState(false);
  const [guess, setGuess] = useState('');

  // Teams State
  const [teamA, setTeamA] = useState<Team>({ name: 'HARVEY', score: 66 });
  const [teamB, setTeamB] = useState<Team>({ name: 'BROADOUS', score: 100 });
  const [editingTeam, setEditingTeam] = useState<'A' | 'B' | null>(null);

  // Active question rounds
  const [rounds, setRounds] = useState<QuestionRound[]>([]);

  const inputRef = useRef<HTMLInputElement>(null);

  // Initialize rounds when game changes
  useEffect(() => {
    if (game && game.rounds.length > 0) {
      const clonedRounds = game.rounds.map((r) => ({
        ...r,
        answers: r.answers.map((a) => ({ ...a, revealed: false })),
      }));
      setRounds(clonedRounds);
      setCurrentRoundIdx(0);
      setRoundScore(0);
      setStrikes(0);
    }
  }, [game]);

  // Subscribe to real-time events from the Host Remote
  useEffect(() => {
    const unsubscribe = subscribeToSync((msg) => {
      if (msg.type === 'REVEAL_ANSWER') {
        setCurrentRoundIdx(msg.roundIdx);
        setRounds((prevRounds) => {
          if (!prevRounds[msg.roundIdx]) return prevRounds;
          const updated = [...prevRounds];
          if (updated[msg.roundIdx].answers[msg.answerIdx]) {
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
        setRoundScore(0);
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
  }, []);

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
      setRoundScore(0);
      setStrikes(0);
      broadcastMessage({ type: 'CHANGE_ROUND', roundIdx: nextIdx });
    }
  };

  const handleNextRound = () => {
    if (currentRoundIdx < rounds.length - 1) {
      const nextIdx = currentRoundIdx + 1;
      setCurrentRoundIdx(nextIdx);
      setRoundScore(0);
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

  // Format slots (standard 8 slots or 10 slots)
  const totalSlots = Math.max(8, Math.ceil(currentRound.answers.length / 2) * 2);
  const halfLength = totalSlots / 2;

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
        <button onClick={onBack} className="broadcast-exit-btn">
          <ArrowLeft size={16} /> Exit Studio
        </button>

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
              LEFT TEAM PODIUM (e.g. HARVEY)
              ======================================================== */}
          <div className="team-podium-column order-2 lg:order-1">
            <div className="team-arch">
              {editingTeam === 'A' ? (
                <input
                  type="text"
                  value={teamA.name}
                  onChange={(e) => {
                    const name = e.target.value.toUpperCase();
                    setTeamA({ ...teamA, name });
                    broadcastMessage({ type: 'UPDATE_TEAM_NAMES', teamAName: name, teamBName: teamB.name });
                  }}
                  onBlur={() => setEditingTeam(null)}
                  autoFocus
                  className="team-name-input-edit"
                />
              ) : (
                <div
                  onClick={() => setEditingTeam('A')}
                  className="team-family-banner cursor-pointer hover:scale-105 transition-transform"
                  title="Click to rename family"
                >
                  {teamA.name}
                </div>
              )}

              {/* Team Desk with Score Display */}
              <div className="team-podium-desk mt-6">
                <span className="desk-score-label">FAMILY SCORE</span>
                <div className="feud-score-bezel">
                  <div className="feud-score-screen desk-score-screen">
                    {teamA.score}
                  </div>
                </div>

                <button
                  onClick={() => handleAwardPoints('A')}
                  disabled={roundScore === 0}
                  className={`award-bank-btn ${roundScore === 0 ? 'disabled' : 'btn-a-active'}`}
                >
                  <Award size={14} /> Award Bank ({roundScore})
                </button>
              </div>
            </div>
          </div>

          {/* ========================================================
              CENTER STAGE: THE ICONIC OVAL GAME BOARD
              ======================================================== */}
          <div className="oval-board-column order-1 lg:order-2">
            
            <div className="oval-board-wrapper">
              
              {/* ATTACHED TOP BANK SCORE */}
              <div className="feud-bank-top">
                <div className="feud-score-bezel">
                  <div className="feud-score-screen top-bank-screen">
                    {roundScore}
                  </div>
                </div>
              </div>

              {/* ATTACHED LEFT WING SCORE */}
              <div className="feud-wing-left hidden md:block">
                <div className="feud-score-bezel">
                  <div className="feud-score-screen wing-screen">
                    {teamA.score}
                  </div>
                </div>
              </div>

              {/* ATTACHED RIGHT WING SCORE */}
              <div className="feud-wing-right hidden md:block">
                <div className="feud-score-bezel">
                  <div className="feud-score-screen wing-screen">
                    {teamB.score}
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

          {/* ========================================================
              RIGHT TEAM PODIUM (e.g. BROADOUS)
              ======================================================== */}
          <div className="team-podium-column order-3">
            <div className="team-arch">
              {editingTeam === 'B' ? (
                <input
                  type="text"
                  value={teamB.name}
                  onChange={(e) => {
                    const name = e.target.value.toUpperCase();
                    setTeamB({ ...teamB, name });
                    broadcastMessage({ type: 'UPDATE_TEAM_NAMES', teamAName: teamA.name, teamBName: name });
                  }}
                  onBlur={() => setEditingTeam(null)}
                  autoFocus
                  className="team-name-input-edit"
                />
              ) : (
                <div
                  onClick={() => setEditingTeam('B')}
                  className="team-family-banner cursor-pointer hover:scale-105 transition-transform"
                  title="Click to rename family"
                >
                  {teamB.name}
                </div>
              )}

              {/* Team Desk with Score Display */}
              <div className="team-podium-desk mt-6">
                <span className="desk-score-label">FAMILY SCORE</span>
                <div className="feud-score-bezel">
                  <div className="feud-score-screen desk-score-screen">
                    {teamB.score}
                  </div>
                </div>

                <button
                  onClick={() => handleAwardPoints('B')}
                  disabled={roundScore === 0}
                  className={`award-bank-btn ${roundScore === 0 ? 'disabled' : 'btn-b-active'}`}
                >
                  <Award size={14} /> Award Bank ({roundScore})
                </button>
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

        {/* Central Floor Family Feud Logo Emblem */}
        <div className="floor-logo-container">
          <div className="floor-logo-oval">
            <div className="floor-logo-text">
              FAMILY FEUD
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
