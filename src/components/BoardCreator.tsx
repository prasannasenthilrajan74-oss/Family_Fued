import React, { useState } from 'react';
import type { Game, QuestionRound } from '../types';
import { Plus, Trash2, Save, Play, Sparkles, ArrowLeft, Check, Copy, ArrowUpDown, HelpCircle } from 'lucide-react';

interface BoardCreatorProps {
  onSaveGame: (game: Game) => void;
  onPlayGame: (game: Game) => void;
  onBack: () => void;
  initialGame?: Game | null;
}

// Built-in starter templates for inspiration
const PRESET_TEMPLATES = [
  {
    name: 'Family Holiday Party',
    rounds: [
      {
        question: 'Name a food you always see on a Thanksgiving or Holiday dinner table.',
        answers: [
          { text: 'Turkey / Ham', points: 38 },
          { text: 'Mashed Potatoes', points: 24 },
          { text: 'Stuffing / Dressing', points: 16 },
          { text: 'Cranberry Sauce', points: 10 },
          { text: 'Pumpkin Pie', points: 7 },
          { text: 'Gravy', points: 5 },
        ]
      },
      {
        question: 'Name something people do when they receive a gift they dislike.',
        answers: [
          { text: 'Fake A Smile / Say Thank You', points: 45 },
          { text: 'Re-gift It', points: 22 },
          { text: 'Return / Exchange It', points: 15 },
          { text: 'Hide It In Closet', points: 10 },
          { text: 'Donate / Sell It', points: 8 },
        ]
      }
    ]
  },
  {
    name: 'Workplace & Office Fun',
    rounds: [
      {
        question: 'Name an excuse people give when they are late for work.',
        answers: [
          { text: 'Heavy Traffic', points: 42 },
          { text: 'Alarm Did Not Go Off', points: 26 },
          { text: 'Car Trouble / Flat Tire', points: 15 },
          { text: 'Doctor / Dentist Appt', points: 9 },
          { text: 'Family Emergency', points: 5 },
          { text: 'Bad Weather', points: 3 },
        ]
      },
      {
        question: 'Name something that ruins an office Zoom or Teams meeting.',
        answers: [
          { text: 'Someone Forgot To Mute', points: 36 },
          { text: 'Barking Dog / Children', points: 24 },
          { text: 'Frozen Screen / Bad Wi-Fi', points: 20 },
          { text: 'Talking While On Mute', points: 12 },
          { text: 'Awkward Silence', points: 8 },
        ]
      }
    ]
  }
];

export const BoardCreator: React.FC<BoardCreatorProps> = ({
  onSaveGame,
  onPlayGame,
  onBack,
  initialGame
}) => {
  const [gameTitle, setGameTitle] = useState(initialGame ? initialGame.name : 'My Custom Feud Show');
  const [rounds, setRounds] = useState<QuestionRound[]>(() => {
    if (initialGame && initialGame.rounds.length > 0) {
      return initialGame.rounds;
    }
    return [
      {
        id: crypto.randomUUID(),
        question: 'Name something people always forget to pack for vacation.',
        answers: [
          { id: crypto.randomUUID(), text: 'Toothbrush / Toothpaste', points: 32, revealed: false },
          { id: crypto.randomUUID(), text: 'Phone Charger', points: 28, revealed: false },
          { id: crypto.randomUUID(), text: 'Sunscreen', points: 16, revealed: false },
          { id: crypto.randomUUID(), text: 'Underwear / Socks', points: 12, revealed: false },
          { id: crypto.randomUUID(), text: 'Swimsuit', points: 7, revealed: false },
          { id: crypto.randomUUID(), text: 'Sunglasses', points: 5, revealed: false },
        ]
      }
    ];
  });

  const [activeRoundIdx, setActiveRoundIdx] = useState(0);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const currentRound = rounds[activeRoundIdx] || rounds[0];

  // Add a new empty round
  const handleAddRound = () => {
    const newRound: QuestionRound = {
      id: crypto.randomUUID(),
      question: `Round ${rounds.length + 1} Question?`,
      answers: [
        { id: crypto.randomUUID(), text: 'Answer 1', points: 30, revealed: false },
        { id: crypto.randomUUID(), text: 'Answer 2', points: 25, revealed: false },
        { id: crypto.randomUUID(), text: 'Answer 3', points: 20, revealed: false },
        { id: crypto.randomUUID(), text: 'Answer 4', points: 15, revealed: false },
      ]
    };
    const updated = [...rounds, newRound];
    setRounds(updated);
    setActiveRoundIdx(updated.length - 1);
  };

  // Duplicate current round
  const handleDuplicateRound = () => {
    if (!currentRound) return;
    const duplicated: QuestionRound = {
      id: crypto.randomUUID(),
      question: `${currentRound.question} (Copy)`,
      answers: currentRound.answers.map((a) => ({ ...a, id: crypto.randomUUID() }))
    };
    const updated = [...rounds, duplicated];
    setRounds(updated);
    setActiveRoundIdx(updated.length - 1);
  };

  // Delete current round
  const handleDeleteRound = (idx: number) => {
    if (rounds.length <= 1) {
      alert('Your game must have at least 1 round.');
      return;
    }
    const updated = rounds.filter((_, i) => i !== idx);
    setRounds(updated);
    setActiveRoundIdx(Math.max(0, activeRoundIdx - 1));
  };

  // Update question prompt
  const handleUpdateQuestion = (text: string) => {
    const updated = [...rounds];
    updated[activeRoundIdx].question = text;
    setRounds(updated);
  };

  // Add answer slot
  const handleAddAnswer = () => {
    if (!currentRound) return;
    if (currentRound.answers.length >= 10) {
      alert('A round can have up to 10 answers.');
      return;
    }
    const updated = [...rounds];
    updated[activeRoundIdx].answers.push({
      id: crypto.randomUUID(),
      text: '',
      points: 5,
      revealed: false
    });
    setRounds(updated);
  };

  // Update specific answer text or points
  const handleUpdateAnswer = (answerIdx: number, field: 'text' | 'points', val: string | number) => {
    const updated = [...rounds];
    if (field === 'text') {
      updated[activeRoundIdx].answers[answerIdx].text = String(val);
    } else {
      updated[activeRoundIdx].answers[answerIdx].points = Math.max(0, Number(val) || 0);
    }
    setRounds(updated);
  };

  // Delete an answer slot
  const handleDeleteAnswer = (answerIdx: number) => {
    if (!currentRound || currentRound.answers.length <= 2) {
      alert('Each round must have at least 2 answers.');
      return;
    }
    const updated = [...rounds];
    updated[activeRoundIdx].answers = updated[activeRoundIdx].answers.filter((_, i) => i !== answerIdx);
    setRounds(updated);
  };

  // Auto-sort answers by point value (highest first)
  const handleSortAnswers = () => {
    if (!currentRound) return;
    const updated = [...rounds];
    updated[activeRoundIdx].answers.sort((a, b) => b.points - a.points);
    setRounds(updated);
  };

  // Load a preset template
  const handleApplyPreset = (template: typeof PRESET_TEMPLATES[0]) => {
    if (confirm(`Load preset "${template.name}"? This will replace current questions.`)) {
      setGameTitle(template.name);
      const newRounds: QuestionRound[] = template.rounds.map((r) => ({
        id: crypto.randomUUID(),
        question: r.question,
        answers: r.answers.map((a) => ({
          id: crypto.randomUUID(),
          text: a.text,
          points: a.points,
          revealed: false
        }))
      }));
      setRounds(newRounds);
      setActiveRoundIdx(0);
    }
  };

  // Save game
  const constructGame = (): Game => {
    return {
      id: initialGame ? initialGame.id : crypto.randomUUID(),
      name: gameTitle.trim() || 'Custom Family Feud Game',
      rounds: rounds.map((r) => ({
        ...r,
        answers: r.answers.filter((a) => a.text.trim().length > 0)
      }))
    };
  };

  const handleSave = () => {
    const game = constructGame();
    onSaveGame(game);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  const handlePlayNow = () => {
    const game = constructGame();
    onSaveGame(game);
    onPlayGame(game);
  };

  const totalPoints = currentRound?.answers.reduce((acc, a) => acc + (Number(a.points) || 0), 0) || 0;

  return (
    <div className="creator-viewport">
      {/* Top Header Bar */}
      <div className="creator-header">
        <button onClick={onBack} className="btn-secondary creator-back-btn">
          <ArrowLeft size={16} /> Back to Lobby
        </button>

        <div className="creator-title-block">
          <span className="creator-subtitle">SURVEY BOARD BUILDER (NO EXCEL NEEDED)</span>
          <h1 className="creator-main-title">Create Custom Feud Show</h1>
        </div>

        <div className="creator-actions-top">
          <button onClick={handleSave} className="creator-btn-save">
            {saveSuccess ? <Check size={16} /> : <Save size={16} />}
            {saveSuccess ? 'Saved to Lobby!' : 'Save Show'}
          </button>
          <button onClick={handlePlayNow} className="creator-btn-play">
            <Play size={16} /> Play on Stage
          </button>
        </div>
      </div>

      <div className="creator-content-container">
        
        {/* Preset Quick Loader Strip */}
        <div className="creator-preset-strip">
          <div className="preset-label">
            <Sparkles size={16} className="text-amber-400" />
            <span>Need Ideas? Quick Templates:</span>
          </div>
          <div className="preset-buttons">
            {PRESET_TEMPLATES.map((tmpl) => (
              <button
                key={tmpl.name}
                onClick={() => handleApplyPreset(tmpl)}
                className="preset-pill-btn"
              >
                {tmpl.name} ({tmpl.rounds.length} rounds)
              </button>
            ))}
          </div>
        </div>

        {/* Game Title Input Box */}
        <div className="creator-card">
          <label className="creator-label">GAME / SHOW TITLE</label>
          <input
            type="text"
            value={gameTitle}
            onChange={(e) => setGameTitle(e.target.value)}
            placeholder="e.g., Saturday Night Family Feud, Smith Family Reunion..."
            className="creator-title-input"
          />
        </div>

        {/* Round Navigation Tabs */}
        <div className="creator-rounds-tabs">
          {rounds.map((r, idx) => (
            <button
              key={r.id}
              onClick={() => setActiveRoundIdx(idx)}
              className={`round-tab-btn ${activeRoundIdx === idx ? 'active' : ''}`}
            >
              <span>Round {idx + 1}</span>
              <span className="round-tab-badge">{r.answers.length} ans</span>
            </button>
          ))}
          <button onClick={handleAddRound} className="round-tab-add">
            <Plus size={16} /> Add Round
          </button>
        </div>

        {/* Active Round Editor Card */}
        {currentRound && (
          <div className="creator-card round-editor-card">
            
            {/* Round Controls Header */}
            <div className="round-editor-header">
              <div className="round-number-badge">
                ROUND {activeRoundIdx + 1} OF {rounds.length}
              </div>

              <div className="round-header-buttons">
                <button
                  onClick={handleSortAnswers}
                  className="btn-secondary round-control-btn"
                  title="Auto-sort answers by points"
                >
                  <ArrowUpDown size={14} /> Sort by Points
                </button>
                <button
                  onClick={handleDuplicateRound}
                  className="btn-secondary round-control-btn"
                  title="Duplicate this question"
                >
                  <Copy size={14} /> Duplicate Round
                </button>
                <button
                  onClick={() => handleDeleteRound(activeRoundIdx)}
                  disabled={rounds.length <= 1}
                  className="round-delete-btn"
                  title="Delete this round"
                >
                  <Trash2 size={14} /> Delete
                </button>
              </div>
            </div>

            {/* Question Input */}
            <div className="question-input-wrapper">
              <label className="creator-label">SURVEY QUESTION PROMPT</label>
              <input
                type="text"
                value={currentRound.question}
                onChange={(e) => handleUpdateQuestion(e.target.value)}
                placeholder="Type the survey question (e.g., Name something you find in the refrigerator)..."
                className="question-input"
              />
            </div>

            {/* Answers Table */}
            <div className="answers-section">
              <div className="answers-header-row">
                <span className="answers-header-title">
                  SURVEY ANSWERS ({currentRound.answers.length} SLOTS)
                </span>
                <span className="answers-total-points">
                  Total Survey Points: <strong>{totalPoints}</strong> / 100
                </span>
              </div>

              <div className="answers-list">
                {currentRound.answers.map((ans, aIdx) => (
                  <div key={ans.id} className="answer-row">
                    {/* Position Number */}
                    <div className="answer-badge-slot">
                      {aIdx + 1}
                    </div>

                    {/* Answer Text Input */}
                    <input
                      type="text"
                      value={ans.text}
                      onChange={(e) => handleUpdateAnswer(aIdx, 'text', e.target.value)}
                      placeholder={`Answer #${aIdx + 1} (e.g. Milk, Traffic, Keys)...`}
                      className="answer-text-input"
                    />

                    {/* Points Input */}
                    <div className="answer-points-box">
                      <span className="points-label">PTS:</span>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={ans.points}
                        onChange={(e) => handleUpdateAnswer(aIdx, 'points', Number(e.target.value))}
                        className="answer-points-input"
                      />
                    </div>

                    {/* Remove Answer Button */}
                    <button
                      onClick={() => handleDeleteAnswer(aIdx)}
                      disabled={currentRound.answers.length <= 2}
                      className="answer-delete-btn"
                      title="Delete answer slot"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>

              {/* Add Answer Button */}
              {currentRound.answers.length < 10 && (
                <button onClick={handleAddAnswer} className="add-answer-btn">
                  <Plus size={16} /> Add Answer Slot (Slot #{currentRound.answers.length + 1})
                </button>
              )}
            </div>

            {/* Tip Banner */}
            <div className="creator-tip">
              <HelpCircle size={18} className="text-amber-400 shrink-0" />
              <span>
                <strong>Host Pro-Tip:</strong> Standard Family Feud boards typically have 6 to 8 answers, totaling approximately 100 points. The TV board will automatically pad and organize slots into two balanced columns!
              </span>
            </div>

          </div>
        )}

      </div>
    </div>
  );
};
