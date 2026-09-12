import React, { useState, useEffect } from 'react';
import type { Game, Team } from '../types';
import { playDing, playBuzz, playWin, playFaceoffBuzzer } from '../utils/audio';
import { broadcastMessage, subscribeToSync } from '../utils/sync';
import {
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Award,
  ArrowLeft,
  Tv,
  CheckCircle2,
  Eye,
  EyeOff
} from 'lucide-react';

interface HostRemoteProps {
  game: Game;
  onBack: () => void;
  onOpenPublicBoard: () => void;
}

export const HostRemote: React.FC<HostRemoteProps> = ({ game, onBack, onOpenPublicBoard }) => {
  const [currentRoundIdx, setCurrentRoundIdx] = useState(0);
  const [roundScore, setRoundScore] = useState(0);
  const [strikes, setStrikes] = useState(0);
  const [revealedAnswers, setRevealedAnswers] = useState<boolean[]>([]);

  // Team states
  const [teamA, setTeamA] = useState<Team>({ name: 'HARVEY', score: 66 });
  const [teamB, setTeamB] = useState<Team>({ name: 'BROADOUS', score: 100 });

  const currentRound = game.rounds[currentRoundIdx];

  // Initialize round revealed status
  useEffect(() => {
    if (currentRound) {
      setRevealedAnswers(new Array(currentRound.answers.length).fill(false));
      setRoundScore(0);
      setStrikes(0);
    }
  }, [currentRoundIdx, currentRound]);

  // Listen to cross-window sync updates
  useEffect(() => {
    const unsubscribe = subscribeToSync((msg) => {
      if (msg.type === 'REVEAL_ANSWER' && msg.roundIdx === currentRoundIdx) {
        setRevealedAnswers((prev) => {
          const updated = [...prev];
          updated[msg.answerIdx] = true;
          return updated;
        });
      } else if (msg.type === 'HIDE_ANSWER' && msg.roundIdx === currentRoundIdx) {
        setRevealedAnswers((prev) => {
          const updated = [...prev];
          updated[msg.answerIdx] = false;
          return updated;
        });
      } else if (msg.type === 'TRIGGER_STRIKE') {
        setStrikes(msg.count);
      } else if (msg.type === 'RESET_STRIKES') {
        setStrikes(0);
      } else if (msg.type === 'CHANGE_ROUND') {
        setCurrentRoundIdx(msg.roundIdx);
      } else if (msg.type === 'UPDATE_SCORES') {
        setTeamA((prev) => ({ ...prev, score: msg.teamAScore }));
        setTeamB((prev) => ({ ...prev, score: msg.teamBScore }));
        setRoundScore(msg.roundScore);
      }
    });

    return unsubscribe;
  }, [currentRoundIdx]);

  // Reveal or hide an answer
  const handleToggleReveal = (answerIdx: number) => {
    if (!currentRound) return;
    const ans = currentRound.answers[answerIdx];
    const isCurrentlyRevealed = revealedAnswers[answerIdx];

    const updated = [...revealedAnswers];
    updated[answerIdx] = !isCurrentlyRevealed;
    setRevealedAnswers(updated);

    if (!isCurrentlyRevealed) {
      playDing();
      const newScore = roundScore + ans.points;
      setRoundScore(newScore);
      broadcastMessage({ type: 'REVEAL_ANSWER', roundIdx: currentRoundIdx, answerIdx });
      broadcastMessage({
        type: 'UPDATE_SCORES',
        teamAScore: teamA.score,
        teamBScore: teamB.score,
        roundScore: newScore
      });

      // Check all revealed
      if (updated.every(Boolean)) {
        setTimeout(() => {
          playWin();
          broadcastMessage({ type: 'PLAY_SFX', sfx: 'win' });
        }, 600);
      }
    } else {
      const newScore = Math.max(0, roundScore - ans.points);
      setRoundScore(newScore);
      broadcastMessage({ type: 'HIDE_ANSWER', roundIdx: currentRoundIdx, answerIdx });
      broadcastMessage({
        type: 'UPDATE_SCORES',
        teamAScore: teamA.score,
        teamBScore: teamB.score,
        roundScore: newScore
      });
    }
  };

  // Trigger strike
  const handleTriggerStrike = () => {
    const next = Math.min(strikes + 1, 3);
    setStrikes(next);
    playBuzz();
    broadcastMessage({ type: 'TRIGGER_STRIKE', count: next });
    broadcastMessage({ type: 'PLAY_SFX', sfx: 'buzz' });
  };

  const handleResetStrikes = () => {
    setStrikes(0);
    broadcastMessage({ type: 'RESET_STRIKES' });
  };

  // Award round bank points to team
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

  // Adjust scores manually
  const handleAdjustScore = (team: 'A' | 'B', delta: number) => {
    if (team === 'A') {
      const newScore = Math.max(0, teamA.score + delta);
      setTeamA((prev) => ({ ...prev, score: newScore }));
      broadcastMessage({
        type: 'UPDATE_SCORES',
        teamAScore: newScore,
        teamBScore: teamB.score,
        roundScore
      });
    } else {
      const newScore = Math.max(0, teamB.score + delta);
      setTeamB((prev) => ({ ...prev, score: newScore }));
      broadcastMessage({
        type: 'UPDATE_SCORES',
        teamAScore: teamA.score,
        teamBScore: newScore,
        roundScore
      });
    }
  };

  // Navigation
  const handlePrevRound = () => {
    if (currentRoundIdx > 0) {
      const newIdx = currentRoundIdx - 1;
      setCurrentRoundIdx(newIdx);
      broadcastMessage({ type: 'CHANGE_ROUND', roundIdx: newIdx });
    }
  };

  const handleNextRound = () => {
    if (currentRoundIdx < game.rounds.length - 1) {
      const newIdx = currentRoundIdx + 1;
      setCurrentRoundIdx(newIdx);
      broadcastMessage({ type: 'CHANGE_ROUND', roundIdx: newIdx });
    }
  };

  const handleResetRound = () => {
    if (confirm('Reset this round? All revealed answers will hide.')) {
      setRevealedAnswers(new Array(currentRound.answers.length).fill(false));
      setRoundScore(0);
      setStrikes(0);
      broadcastMessage({ type: 'RESET_ROUND', roundIdx: currentRoundIdx });
      broadcastMessage({
        type: 'UPDATE_SCORES',
        teamAScore: teamA.score,
        teamBScore: teamB.score,
        roundScore: 0
      });
    }
  };

  if (!currentRound) {
    return (
      <div className="host-viewport flex items-center justify-center">
        <div className="text-center p-8">
          <h2 className="text-xl font-bold text-slate-300">No rounds available in this game deck.</h2>
          <button onClick={onBack} className="btn-secondary mt-4 px-4 py-2 rounded-lg">
            Back to Lobby
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="host-viewport">
      {/* Top Host Bar */}
      <div className="host-header">
        <div className="host-header-left">
          <button onClick={onBack} className="btn-secondary host-back-btn">
            <ArrowLeft size={16} /> Exit Host
          </button>
          
          <div className="sync-live-badge">
            <span className="live-dot" />
            <span>LIVE SYNC ACTIVE (DUAL-SCREEN READY)</span>
          </div>
        </div>

        <div className="host-header-center">
          <span className="host-game-title">{game.name}</span>
          <span className="host-round-indicator">ROUND {currentRoundIdx + 1} OF {game.rounds.length}</span>
        </div>

        <div className="host-header-right">
          <button onClick={onOpenPublicBoard} className="host-open-public-btn">
            <Tv size={16} />
            <span>Open Public Board (Projector/TV)</span>
            <ExternalLink size={14} />
          </button>
        </div>
      </div>

      <div className="host-content-grid">
        
        {/* LEFT COLUMN: THE SECRET ANSWERS CONTROL DECK */}
        <div className="host-main-panel">
          
          {/* Question Banner */}
          <div className="host-card question-card">
            <div className="card-tag">SECRET SURVEY QUESTION (AUDIENCE SEES THIS ON SCREEN)</div>
            <h2 className="host-question-text">
              "{currentRound.question}"
            </h2>
          </div>

          {/* Answers Control Deck */}
          <div className="host-card answers-control-card">
            <div className="answers-header-bar">
              <span className="card-tag">
                ANSWER TILES CONTROLLER ({currentRound.answers.length} ANSWERS)
              </span>
              <span className="privacy-notice">
                🔒 Hidden from audience screen until you reveal
              </span>
            </div>

            <div className="answers-deck-grid">
              {currentRound.answers.map((ans, idx) => {
                const isRevealed = revealedAnswers[idx];

                return (
                  <div
                    key={ans.id}
                    className={`host-answer-row ${isRevealed ? 'revealed' : 'hidden'}`}
                  >
                    <div className="host-answer-rank">{idx + 1}</div>

                    <div className="host-answer-info">
                      <span className="host-answer-title">{ans.text}</span>
                      <span className="host-answer-pts">{ans.points} Points</span>
                    </div>

                    <button
                      onClick={() => handleToggleReveal(idx)}
                      className={`host-toggle-btn ${isRevealed ? 'btn-hide' : 'btn-reveal'}`}
                    >
                      {isRevealed ? (
                        <>
                          <CheckCircle2 size={16} />
                          <span>ON STAGE (Click to Hide)</span>
                          <EyeOff size={14} />
                        </>
                      ) : (
                        <>
                          <Eye size={16} />
                          <span>REVEAL ON STAGE</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Quick All-Reveal or Reset */}
            <div className="quick-answer-tools">
              <button
                onClick={() => {
                  currentRound.answers.forEach((_, i) => {
                    if (!revealedAnswers[i]) handleToggleReveal(i);
                  });
                }}
                className="btn-secondary text-xs font-bold py-2 px-4 rounded-lg"
              >
                Reveal All Remaining Answers
              </button>
              <button
                onClick={handleResetRound}
                className="btn-secondary text-xs font-bold py-2 px-4 rounded-lg text-rose-400 hover:text-rose-300"
              >
                <RefreshCw size={13} className="inline mr-1" /> Reset This Round
              </button>
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: STRIKES, TEAMS, SCORE AWARDS & SFX */}
        <div className="host-side-panel">
          
          {/* 1. Round Bank Score & Awarding */}
          <div className="host-card bank-award-card">
            <span className="card-tag">ROUND BANK POINTS</span>
            
            <div className="bank-score-readout">
              {roundScore}
            </div>

            <div className="award-buttons-row">
              <button
                onClick={() => handleAwardPoints('A')}
                disabled={roundScore === 0}
                className="btn-award btn-award-a"
              >
                <Award size={16} />
                <span>Award Bank to {teamA.name}</span>
              </button>

              <button
                onClick={() => handleAwardPoints('B')}
                disabled={roundScore === 0}
                className="btn-award btn-award-b"
              >
                <Award size={16} />
                <span>Award Bank to {teamB.name}</span>
              </button>
            </div>
          </div>

          {/* 2. Strikes Buzzer Controller */}
          <div className="host-card strike-controller-card">
            <div className="flex justify-between items-center mb-2">
              <span className="card-tag">WRONG ANSWER STRIKES</span>
              <button
                onClick={handleResetStrikes}
                className="text-xs text-slate-400 hover:text-amber-400 font-bold underline"
              >
                Reset Strikes
              </button>
            </div>

            {/* Big Strike Trigger Button */}
            <button onClick={handleTriggerStrike} className="host-big-strike-btn">
              <span className="strike-x-big">X</span>
              <span className="strike-btn-text">TRIGGER STRIKE BUZZER (WRONG ANSWER)</span>
            </button>

            {/* Strike Indicators */}
            <div className="host-strike-indicators">
              {[1, 2, 3].map((num) => (
                <div
                  key={num}
                  onClick={() => {
                    if (num <= strikes) {
                      setStrikes(num - 1);
                      broadcastMessage({ type: 'TRIGGER_STRIKE', count: num - 1 });
                    } else {
                      setStrikes(num);
                      playBuzz();
                      broadcastMessage({ type: 'TRIGGER_STRIKE', count: num });
                    }
                  }}
                  className={`host-strike-box ${num <= strikes ? 'active' : ''}`}
                >
                  X
                </div>
              ))}
            </div>
          </div>

          {/* 3. Team Scores & Quick Adjusters */}
          <div className="host-card teams-score-card">
            <span className="card-tag">FAMILY SCORES (LIVE ON SCREEN)</span>

            <div className="host-team-row">
              <div className="host-team-details">
                <span className="team-indicator-dot dot-blue" />
                <input
                  type="text"
                  value={teamA.name}
                  onChange={(e) => {
                    const name = e.target.value.toUpperCase();
                    setTeamA((prev) => ({ ...prev, name }));
                    broadcastMessage({ type: 'UPDATE_TEAM_NAMES', teamAName: name, teamBName: teamB.name });
                  }}
                  className="host-team-name-input"
                />
              </div>

              <div className="host-score-adjust-group">
                <button onClick={() => handleAdjustScore('A', -10)} className="score-step-btn">-10</button>
                <span className="host-score-number score-a">{teamA.score}</span>
                <button onClick={() => handleAdjustScore('A', 10)} className="score-step-btn">+10</button>
              </div>
            </div>

            <div className="host-team-row">
              <div className="host-team-details">
                <span className="team-indicator-dot dot-gold" />
                <input
                  type="text"
                  value={teamB.name}
                  onChange={(e) => {
                    const name = e.target.value.toUpperCase();
                    setTeamB((prev) => ({ ...prev, name }));
                    broadcastMessage({ type: 'UPDATE_TEAM_NAMES', teamAName: teamA.name, teamBName: name });
                  }}
                  className="host-team-name-input"
                />
              </div>

              <div className="host-score-adjust-group">
                <button onClick={() => handleAdjustScore('B', -10)} className="score-step-btn">-10</button>
                <span className="host-score-number score-b">{teamB.score}</span>
                <button onClick={() => handleAdjustScore('B', 10)} className="score-step-btn">+10</button>
              </div>
            </div>
          </div>

          {/* 4. SFX Soundboard */}
          <div className="host-card soundboard-card">
            <span className="card-tag">STUDIO SOUND EFFECTS</span>
            <div className="grid grid-cols-2 gap-2 mt-2">
              <button
                onClick={() => {
                  playDing();
                  broadcastMessage({ type: 'PLAY_SFX', sfx: 'ding' });
                }}
                className="btn-secondary sfx-btn sfx-ding"
              >
                🔔 Bell Ding
              </button>
              <button
                onClick={() => {
                  playBuzz();
                  broadcastMessage({ type: 'PLAY_SFX', sfx: 'buzz' });
                }}
                className="btn-secondary sfx-btn sfx-buzz"
              >
                ❌ Strike Buzzer
              </button>
              <button
                onClick={() => {
                  playFaceoffBuzzer();
                  broadcastMessage({ type: 'PLAY_SFX', sfx: 'faceoff' });
                }}
                className="btn-secondary sfx-btn sfx-faceoff"
              >
                🔴 Face-Off Buzzer
              </button>
              <button
                onClick={() => {
                  playWin();
                  broadcastMessage({ type: 'PLAY_SFX', sfx: 'win' });
                }}
                className="btn-secondary sfx-btn sfx-win"
              >
                🎉 Win Fanfare
              </button>
            </div>
          </div>

          {/* 5. Round Navigator */}
          <div className="host-card round-nav-card">
            <div className="flex justify-between items-center">
              <button
                onClick={handlePrevRound}
                disabled={currentRoundIdx === 0}
                className="host-nav-btn"
              >
                <ChevronLeft size={16} /> Prev Round
              </button>

              <span className="text-xs font-extrabold text-amber-400">
                ROUND {currentRoundIdx + 1} / {game.rounds.length}
              </span>

              <button
                onClick={handleNextRound}
                disabled={currentRoundIdx === game.rounds.length - 1}
                className="host-nav-btn"
              >
                Next Round <ChevronRight size={16} />
              </button>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
