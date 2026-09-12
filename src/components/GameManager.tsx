import React, { useState } from 'react';
import type { Game, QuestionRound, Answer } from '../types';
import { Plus, Trash2, Save, ArrowLeft, Upload, Download, Edit2, Play, Eye } from 'lucide-react';

interface GameManagerProps {
  games: Game[];
  onSaveGames: (updatedGames: Game[]) => void;
  onBack: () => void;
  onSelectGameToPlay: (game: Game) => void;
}

export const GameManager: React.FC<GameManagerProps> = ({
  games,
  onSaveGames,
  onBack,
  onSelectGameToPlay,
}) => {
  const [activeGame, setActiveGame] = useState<Game | null>(null);
  const [editingRoundId, setEditingRoundId] = useState<string | null>(null);
  const [newGameName, setNewGameName] = useState('');
  const [isCreatingGame, setIsCreatingGame] = useState(false);

  // Round Edit States
  const [roundQuestion, setRoundQuestion] = useState('');
  const [roundAnswers, setRoundAnswers] = useState<Answer[]>([]);

  // Create a new empty game
  const handleCreateGame = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGameName.trim()) return;

    const newGame: Game = {
      id: crypto.randomUUID(),
      name: newGameName.trim(),
      rounds: [],
    };

    const updated = [...games, newGame];
    onSaveGames(updated);
    setActiveGame(newGame);
    setNewGameName('');
    setIsCreatingGame(false);
  };

  // Delete a game
  const handleDeleteGame = (gameId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this game?')) {
      const updated = games.filter((g) => g.id !== gameId);
      onSaveGames(updated);
      if (activeGame?.id === gameId) {
        setActiveGame(null);
      }
    }
  };

  // Add a round to active game
  const handleAddRound = () => {
    if (!activeGame) return;

    const newRound: QuestionRound = {
      id: crypto.randomUUID(),
      question: 'New Question?',
      answers: [
        { id: crypto.randomUUID(), text: 'Answer 1', points: 30, revealed: false },
        { id: crypto.randomUUID(), text: 'Answer 2', points: 20, revealed: false },
      ],
    };

    const updatedRounds = [...activeGame.rounds, newRound];
    const updatedGame = { ...activeGame, rounds: updatedRounds };
    const updatedGames = games.map((g) => (g.id === activeGame.id ? updatedGame : g));

    setActiveGame(updatedGame);
    onSaveGames(updatedGames);
    handleStartEditRound(newRound);
  };

  // Delete a round
  const handleDeleteRound = (roundId: string) => {
    if (!activeGame) return;
    if (confirm('Delete this round/question?')) {
      const updatedRounds = activeGame.rounds.filter((r) => r.id !== roundId);
      const updatedGame = { ...activeGame, rounds: updatedRounds };
      const updatedGames = games.map((g) => (g.id === activeGame.id ? updatedGame : g));

      setActiveGame(updatedGame);
      onSaveGames(updatedGames);
      if (editingRoundId === roundId) {
        setEditingRoundId(null);
      }
    }
  };

  // Start editing a round
  const handleStartEditRound = (round: QuestionRound) => {
    setEditingRoundId(round.id);
    setRoundQuestion(round.question);
    setRoundAnswers([...round.answers]);
  };

  // Add answer slot (up to 10)
  const handleAddAnswer = () => {
    if (roundAnswers.length >= 10) {
      alert('A round can have a maximum of 10 answers.');
      return;
    }
    setRoundAnswers([
      ...roundAnswers,
      { id: crypto.randomUUID(), text: '', points: 5, revealed: false },
    ]);
  };

  // Remove answer slot
  const handleRemoveAnswer = (ansId: string) => {
    setRoundAnswers(roundAnswers.filter((a) => a.id !== ansId));
  };

  // Update answer text/points
  const handleUpdateAnswer = (ansId: string, field: 'text' | 'points', value: any) => {
    setRoundAnswers(
      roundAnswers.map((a) => {
        if (a.id === ansId) {
          return {
            ...a,
            [field]: field === 'points' ? parseInt(value) || 0 : value,
          };
        }
        return a;
      })
    );
  };

  // Save the currently edited round
  const handleSaveRound = () => {
    if (!activeGame || !editingRoundId) return;

    // Validate answers (filter out empty names)
    const validAnswers = roundAnswers.filter((a) => a.text.trim() !== '');
    if (validAnswers.length === 0) {
      alert('Please add at least one valid answer.');
      return;
    }

    const updatedRounds = activeGame.rounds.map((r) => {
      if (r.id === editingRoundId) {
        return {
          ...r,
          question: roundQuestion.trim() || 'Untitled Question',
          answers: validAnswers.map((a) => ({
            ...a,
            // Ensure values are correct
            text: a.text.trim(),
            points: Number(a.points) || 1,
          })),
        };
      }
      return r;
    });

    const updatedGame = { ...activeGame, rounds: updatedRounds };
    const updatedGames = games.map((g) => (g.id === activeGame.id ? updatedGame : g));

    setActiveGame(updatedGame);
    onSaveGames(updatedGames);
    setEditingRoundId(null);
  };

  // Export game to JSON file
  const handleExportGame = (game: Game) => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(game, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `${game.name.replace(/\s+/g, '_')}_family_feud.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Import game from JSON file
  const handleImportGame = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const importedGame = JSON.parse(event.target?.result as string) as Game;
        if (!importedGame.name || !Array.isArray(importedGame.rounds)) {
          throw new Error('Invalid file structure. Game must have a name and list of rounds.');
        }

        // Standardize IDs to avoid collision
        const gameId = crypto.randomUUID();
        const standardizedRounds = importedGame.rounds.map((r) => ({
          ...r,
          id: crypto.randomUUID(),
          answers: r.answers.map((a) => ({
            ...a,
            id: crypto.randomUUID(),
            revealed: false,
          })),
        }));

        const finalGame: Game = {
          ...importedGame,
          id: gameId,
          rounds: standardizedRounds,
        };

        const updated = [...games, finalGame];
        onSaveGames(updated);
        setActiveGame(finalGame);
        alert(`Successfully imported "${finalGame.name}"!`);
      } catch (err: any) {
        alert(`Failed to import game: ${err.message || 'Invalid JSON file'}`);
      }
    };
    reader.readAsText(file);
    e.target.value = ''; // Reset file input
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <button
          onClick={activeGame ? () => setActiveGame(null) : onBack}
          className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors btn-secondary px-4 py-2 rounded-lg"
        >
          <ArrowLeft size={18} />
          {activeGame ? 'Back to Games List' : 'Back to Main Menu'}
        </button>

        <h1 className="text-3xl font-bold bg-gradient-to-r from-amber-400 to-blue-400 bg-clip-text text-transparent font-sans">
          {activeGame ? `Editing: ${activeGame.name}` : 'Family Feud Creator Dashboard'}
        </h1>

        {!activeGame && (
          <div className="flex gap-3">
            <label className="flex items-center gap-2 cursor-pointer btn-secondary px-4 py-2 rounded-lg text-sm">
              <Upload size={16} />
              Import Game JSON
              <input
                type="file"
                accept=".json"
                className="hidden"
                onChange={handleImportGame}
              />
            </label>
            <button
              onClick={() => setIsCreatingGame(true)}
              className="flex items-center gap-2 btn-primary px-4 py-2 rounded-lg text-sm"
            >
              <Plus size={16} />
              Create Game
            </button>
          </div>
        )}
      </div>

      {/* Main View: Game List or Game Editing Detail */}
      {!activeGame ? (
        <div>
          {/* Create Game Dialog */}
          {isCreatingGame && (
            <div className="glass-panel p-6 rounded-xl border border-amber-500/20 mb-8 max-w-md mx-auto">
              <h3 className="text-lg font-bold mb-4 font-sans text-amber-400">Create New Custom Game</h3>
              <form onSubmit={handleCreateGame} className="flex flex-col gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                    Game/Show Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newGameName}
                    onChange={(e) => setNewGameName(e.target.value)}
                    placeholder="e.g., Thanksgiving Special 2026"
                    className="w-full bg-slate-950/60 border border-slate-700 focus:border-amber-400 rounded-lg p-3 outline-none text-white transition-all"
                  />
                </div>
                <div className="flex justify-end gap-3 mt-2">
                  <button
                    type="button"
                    onClick={() => setIsCreatingGame(false)}
                    className="btn-secondary px-4 py-2 rounded-lg text-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-primary px-4 py-2 rounded-lg text-sm"
                  >
                    Create Game
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* List of Games */}
          {games.length === 0 ? (
            <div className="glass-panel p-12 text-center rounded-2xl border border-slate-800">
              <h3 className="text-xl font-bold mb-2">No Games Created Yet</h3>
              <p className="text-slate-400 mb-6 text-sm">
                Get started by creating a new game, or import a pre-made JSON game package.
              </p>
              <button
                onClick={() => setIsCreatingGame(true)}
                className="btn-primary px-6 py-3 rounded-lg button-pulse"
              >
                Create My First Game
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {games.map((game) => (
                <div
                  key={game.id}
                  onClick={() => setActiveGame(game)}
                  className="glass-panel glass-panel-hover p-6 rounded-xl flex flex-col justify-between h-48 cursor-pointer relative group"
                >
                  <div>
                    <h3 className="text-xl font-bold text-slate-200 mb-2 truncate group-hover:text-amber-400 transition-colors">
                      {game.name}
                    </h3>
                    <p className="text-sm text-slate-400">
                      {game.rounds.length} {game.rounds.length === 1 ? 'Round' : 'Rounds'} / Pages
                    </p>
                  </div>

                  <div className="flex gap-2 mt-4 justify-between items-center">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectGameToPlay(game);
                      }}
                      disabled={game.rounds.length === 0}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        game.rounds.length === 0
                          ? 'bg-slate-800/40 text-slate-600 cursor-not-allowed'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      } transition-all`}
                      title={game.rounds.length === 0 ? 'Add rounds before playing' : 'Play Game'}
                    >
                      <Play size={12} />
                      Play
                    </button>

                    <div className="flex gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleExportGame(game);
                        }}
                        className="p-1.5 hover:bg-slate-800 rounded-md text-blue-400 hover:text-blue-300 transition-all"
                        title="Export JSON"
                      >
                        <Download size={14} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveGame(game);
                        }}
                        className="p-1.5 hover:bg-slate-800 rounded-md text-amber-400 hover:text-amber-300 transition-all"
                        title="Edit Game"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        onClick={(e) => handleDeleteGame(game.id, e)}
                        className="p-1.5 hover:bg-slate-800 rounded-md text-rose-500 hover:text-rose-400 transition-all"
                        title="Delete Game"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Edit Game View */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left panel: List of Rounds */}
          <div className="lg:col-span-1 flex flex-col gap-4">
            <div className="glass-panel p-5 rounded-2xl flex flex-col justify-between min-h-[400px]">
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="font-bold text-slate-300 font-sans text-sm uppercase tracking-wider">
                    Game Rounds (Pages)
                  </h3>
                  <button
                    onClick={handleAddRound}
                    className="flex items-center gap-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-3 py-1.5 rounded-lg text-xs transition-colors"
                  >
                    <Plus size={12} /> Add Round
                  </button>
                </div>

                {activeGame.rounds.length === 0 ? (
                  <p className="text-slate-500 text-sm text-center py-8">
                    No rounds created yet. Click "Add Round" above to create one.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2 max-h-[350px] overflow-y-auto pr-1">
                    {activeGame.rounds.map((round, idx) => (
                      <div
                        key={round.id}
                        onClick={() => handleStartEditRound(round)}
                        className={`flex items-center justify-between p-3 rounded-lg cursor-pointer transition-all border ${
                          editingRoundId === round.id
                            ? 'bg-blue-900/30 border-blue-500 text-white'
                            : 'bg-slate-950/40 border-slate-800/80 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex-1 truncate mr-2">
                          <span className="text-xs font-bold text-slate-500 mr-2">
                            #{idx + 1}
                          </span>
                          <span className="text-sm font-medium">{round.question}</span>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteRound(round.id);
                          }}
                          className="text-slate-500 hover:text-rose-400 p-1 transition-colors"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-800 flex flex-col gap-2">
                <button
                  onClick={() => onSelectGameToPlay(activeGame)}
                  disabled={activeGame.rounds.length === 0}
                  className={`w-full py-3 rounded-xl flex items-center justify-center gap-2 font-bold ${
                    activeGame.rounds.length === 0
                      ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white button-pulse'
                  }`}
                >
                  <Play size={16} />
                  Play This Game
                </button>
              </div>
            </div>
          </div>

          {/* Right panel: Edit selected Round */}
          <div className="lg:col-span-2">
            {editingRoundId ? (
              <div className="glass-panel p-6 rounded-2xl flex flex-col gap-6">
                <div>
                  <h3 className="text-lg font-bold text-slate-200 mb-4 font-sans border-b border-slate-800 pb-2">
                    Edit Round Settings
                  </h3>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide mb-2">
                    Round Question
                  </label>
                  <input
                    type="text"
                    value={roundQuestion}
                    onChange={(e) => setRoundQuestion(e.target.value)}
                    placeholder="e.g., Name something people do when they are nervous?"
                    className="w-full bg-slate-950/60 border border-slate-700 focus:border-amber-400 rounded-lg p-3 outline-none text-white transition-all text-base"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-wide">
                        Answers & Point Values
                      </label>
                      <span className="text-slate-500 text-xs font-medium">
                        Enter answers in priority order. Max 10 slots.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddAnswer}
                      disabled={roundAnswers.length >= 10}
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        roundAnswers.length >= 10
                          ? 'bg-slate-800 text-slate-600 cursor-not-allowed'
                          : 'bg-blue-600 hover:bg-blue-500 text-white'
                      } transition-colors`}
                    >
                      <Plus size={12} /> Add Answer Slot
                    </button>
                  </div>

                  <div className="flex flex-col gap-3 max-h-[400px] overflow-y-auto pr-1">
                    {roundAnswers.map((ans, idx) => (
                      <div key={ans.id} className="flex gap-3 items-center">
                        <div className="w-8 text-sm font-bold text-slate-500 text-center">
                          {idx + 1}
                        </div>
                        <input
                          type="text"
                          required
                          value={ans.text}
                          onChange={(e) => handleUpdateAnswer(ans.id, 'text', e.target.value)}
                          placeholder={`Answer ${idx + 1}`}
                          className="flex-1 bg-slate-950/60 border border-slate-700 focus:border-amber-400 rounded-lg px-3 py-2 outline-none text-sm text-white"
                        />
                        <input
                          type="number"
                          required
                          min="1"
                          max="100"
                          value={ans.points || ''}
                          onChange={(e) => handleUpdateAnswer(ans.id, 'points', e.target.value)}
                          placeholder="Pts"
                          className="w-20 bg-slate-950/60 border border-slate-700 focus:border-amber-400 rounded-lg px-3 py-2 outline-none text-sm text-white text-center font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveAnswer(ans.id)}
                          className="p-2 hover:bg-slate-800 text-rose-500 hover:text-rose-400 rounded-lg transition-colors"
                          title="Delete slot"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setEditingRoundId(null)}
                    className="btn-secondary px-5 py-2.5 rounded-lg text-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveRound}
                    className="btn-primary px-5 py-2.5 rounded-lg text-sm flex items-center gap-2"
                  >
                    <Save size={16} />
                    Save Round
                  </button>
                </div>
              </div>
            ) : (
              <div className="glass-panel p-12 text-center rounded-2xl border border-slate-800 h-full flex flex-col justify-center items-center">
                <Eye size={48} className="text-slate-600 mb-4" />
                <h3 className="text-lg font-bold text-slate-300 mb-1">No Round Selected</h3>
                <p className="text-slate-500 text-sm max-w-sm">
                  Select a round from the list on the left to edit its question and answers, or click "Add Round" to start a new page.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
