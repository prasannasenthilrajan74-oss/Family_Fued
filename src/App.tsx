import { useState, useEffect } from 'react';
import type { Game } from './types';
import { GameBoard } from './components/GameBoard';
import { HostRemote } from './components/HostRemote';
import { BoardCreator } from './components/BoardCreator';
import {
  Tv,
  Sliders,
  PlusCircle,
  Play,
  HelpCircle,
  Gamepad2,
  Sparkles,
  Info
} from 'lucide-react';
import './App.css';

// Default games preloaded for the user
const DEFAULT_GAMES: Game[] = [
  {
    id: 'default-game-grocery',
    name: 'Feud Essentials (10-Answer Rounds)',
    rounds: [
      {
        id: 'round-grocery',
        question: 'Name something you buy at a grocery store.',
        answers: [
          { id: '1', text: 'Milk', points: 25, revealed: false },
          { id: '2', text: 'Bread', points: 18, revealed: false },
          { id: '3', text: 'Eggs', points: 15, revealed: false },
          { id: '4', text: 'Bananas / Fruits', points: 12, revealed: false },
          { id: '5', text: 'Vegetables', points: 9, revealed: false },
          { id: '6', text: 'Cheese', points: 7, revealed: false },
          { id: '7', text: 'Toilet Paper', points: 5, revealed: false },
          { id: '8', text: 'Chips / Snacks', points: 4, revealed: false },
          { id: '9', text: 'Chicken / Meat', points: 3, revealed: false },
          { id: '10', text: 'Ice Cream', points: 2, revealed: false }
        ]
      },
      {
        id: 'round-late-work',
        question: 'Name something that might make a person late for work.',
        answers: [
          { id: '11', text: 'Traffic Jam', points: 30, revealed: false },
          { id: '12', text: 'Oversleeping / Alarm Failed', points: 24, revealed: false },
          { id: '13', text: 'Car Trouble', points: 15, revealed: false },
          { id: '14', text: 'Getting Kids Ready', points: 9, revealed: false },
          { id: '15', text: 'Bad Weather', points: 7, revealed: false },
          { id: '16', text: 'Lost Car Keys', points: 5, revealed: false },
          { id: '17', text: 'Coffee Run', points: 4, revealed: false },
          { id: '18', text: 'Spilling Drink On Clothes', points: 3, revealed: false },
          { id: '19', text: 'Missed Bus / Train', points: 2, revealed: false },
          { id: '20', text: 'Forgot Wallet / Phone', points: 1, revealed: false }
        ]
      }
    ]
  },
  {
    id: 'default-game-favorites',
    name: 'Family Classics (Standard Rounds)',
    rounds: [
      {
        id: 'round-closet',
        question: 'Name something you might find in a closet.',
        answers: [
          { id: '21', text: 'Hangers', points: 35, revealed: false },
          { id: '22', text: 'Shoes', points: 24, revealed: false },
          { id: '23', text: 'Coats / Jackets', points: 18, revealed: false },
          { id: '24', text: 'Storage Boxes', points: 11, revealed: false },
          { id: '25', text: 'Dust Rabbits', points: 6, revealed: false },
          { id: '26', text: 'Vacuum Cleaner', points: 4, revealed: false },
          { id: '27', text: 'Umbrella', points: 2, revealed: false }
        ]
      },
      {
        id: 'round-nervous',
        question: 'Name something people do when they are nervous.',
        answers: [
          { id: '28', text: 'Bite Nails', points: 40, revealed: false },
          { id: '29', text: 'Sweat / Perspire', points: 20, revealed: false },
          { id: '30', text: 'Fidget / Shake Hands', points: 15, revealed: false },
          { id: '31', text: 'Stutter / Talk Fast', points: 10, revealed: false },
          { id: '32', text: 'Pace Around', points: 8, revealed: false },
          { id: '33', text: 'Avoid Eye Contact', points: 7, revealed: false }
        ]
      }
    ]
  }
];

function App() {
  const [view, setView] = useState<'landing' | 'play' | 'host' | 'creator'>('landing');
  const [games, setGames] = useState<Game[]>([]);
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  // Load games from localStorage or preload
  useEffect(() => {
    let loadedGames = DEFAULT_GAMES;
    const saved = localStorage.getItem('family_feud_games');
    if (saved) {
      try {
        loadedGames = JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved games', e);
      }
    } else {
      localStorage.setItem('family_feud_games', JSON.stringify(DEFAULT_GAMES));
    }
    setGames(loadedGames);

    // Check URL parameters for direct multi-screen launches (?view=host or ?view=play)
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    const gameIdParam = params.get('gameId');

    const targetGame = gameIdParam
      ? loadedGames.find((g) => g.id === gameIdParam) || loadedGames[0]
      : loadedGames[0];

    if (viewParam === 'play' && targetGame) {
      setSelectedGame(targetGame);
      setView('play');
    } else if (viewParam === 'host' && targetGame) {
      setSelectedGame(targetGame);
      setView('host');
    } else if (viewParam === 'creator') {
      setView('creator');
    }
  }, []);

  const handleSaveGame = (gameToSave: Game) => {
    const existingIdx = games.findIndex((g) => g.id === gameToSave.id);
    let updated: Game[];
    if (existingIdx !== -1) {
      updated = [...games];
      updated[existingIdx] = gameToSave;
    } else {
      updated = [gameToSave, ...games];
    }
    setGames(updated);
    localStorage.setItem('family_feud_games', JSON.stringify(updated));
  };

  const handlePlayOnAudienceStage = (game: Game) => {
    setSelectedGame(game);
    setView('play');
  };

  const handleOpenHostRemote = (game: Game) => {
    setSelectedGame(game);
    setView('host');
  };

  // Open audience stage in a new window/tab for the projector/TV
  const handleOpenAudienceWindow = (gameId: string) => {
    const url = `${window.location.origin}${window.location.pathname}?view=play&gameId=${gameId}`;
    window.open(url, 'FeudPublicBoard', 'width=1280,height=800');
  };

  // Open host remote in a new window/tab for the host laptop
  const handleOpenHostWindow = (gameId: string) => {
    const url = `${window.location.origin}${window.location.pathname}?view=host&gameId=${gameId}`;
    window.open(url, 'FeudHostRemote', 'width=1100,height=800');
  };

  return (
    <div className="min-h-screen">
      
      {/* ========================================================
          1. MAIN LOBBY PAGE
          ======================================================== */}
      {view === 'landing' && (
        <div className="lobby-container">
          
          {/* Top Nav Bar */}
          <nav className="lobby-nav">
            <div className="lobby-nav-brand" onClick={() => setView('landing')}>
              <div className="lobby-logo-badge">
                <Gamepad2 size={22} />
              </div>
              <span className="lobby-brand-text">FAMILY FEUD LIVE</span>
            </div>

            <div className="lobby-nav-links">
              <button
                onClick={() => setView('landing')}
                className="lobby-nav-btn active"
              >
                Show Lobby
              </button>
              <button
                onClick={() => setView('creator')}
                className="lobby-nav-btn"
              >
                + Board Creator
              </button>
            </div>
          </nav>

          {/* Hero Section with Glowing 3D Marquee Title */}
          <header className="lobby-hero">
            <div className="lobby-badge-strip">
              <Sparkles size={14} /> LIVE TV GAME SHOW SIMULATOR
            </div>

            <h1 className="feud-marquee-title">
              FAMILY FEUD
            </h1>

            <p className="lobby-hero-desc">
              Host the ultimate survey challenge at home! Designed for party projectors and TV screens with an authentic Steve Harvey era set, live ding sounds, buzzer strikes, and a private host controller.
            </p>
          </header>

          {/* The 3 Core Feature Action Cards */}
          <section className="lobby-action-grid">
            
            {/* Card 1: Projector Audience Screen */}
            <div className="lobby-card lobby-card-tv">
              <div>
                <div className="lobby-card-icon icon-blue">
                  <Tv size={28} />
                </div>
                <h2 className="lobby-card-title">1. Audience Screen (TV)</h2>
                <p className="lobby-card-desc">
                  Full-screen Steve Harvey studio set for your TV or Projector. Shows only the iconic board, question, scores, and buzzers. <strong>Zero spoilers for the audience!</strong>
                </p>
              </div>

              <button
                onClick={() => handlePlayOnAudienceStage(games[0] || DEFAULT_GAMES[0])}
                className="lobby-card-btn btn-primary"
              >
                <Play size={18} /> Launch Audience Screen
              </button>
            </div>

            {/* Card 2: Private Host Remote */}
            <div className="lobby-card lobby-card-host">
              <div>
                <div className="lobby-card-icon icon-gold">
                  <Sliders size={28} />
                </div>
                <h2 className="lobby-card-title">2. Host Remote (Private)</h2>
                <p className="lobby-card-desc">
                  Keep this on your laptop or phone! Shows all hidden answers, point values, 1-click reveal buttons, team score dials, and the Wrong Strike (X) buzzer.
                </p>
              </div>

              <button
                onClick={() => handleOpenHostRemote(games[0] || DEFAULT_GAMES[0])}
                className="lobby-card-btn btn-secondary"
                style={{ borderColor: 'rgba(245, 158, 11, 0.4)', color: '#fbbf24' }}
              >
                <Sliders size={18} /> Open Host Remote
              </button>
            </div>

            {/* Card 3: Visual Board Creator */}
            <div className="lobby-card lobby-card-create">
              <div>
                <div className="lobby-card-icon icon-green">
                  <PlusCircle size={28} />
                </div>
                <h2 className="lobby-card-title">3. Visual Board Creator</h2>
                <p className="lobby-card-desc">
                  Build your own custom survey decks with questions and answers. <strong>No Excel or spreadsheets needed!</strong> Includes ready-to-use party templates.
                </p>
              </div>

              <button
                onClick={() => setView('creator')}
                className="lobby-card-btn btn-secondary"
                style={{ borderColor: 'rgba(52, 211, 153, 0.4)', color: '#34d399' }}
              >
                <PlusCircle size={18} /> Create Custom Board
              </button>
            </div>

          </section>

          {/* Ready-to-Play Survey Decks Grid */}
          <section className="lobby-decks-section">
            <div className="section-header-row">
              <h3 className="section-title">Available Survey Decks ({games.length})</h3>
              <button
                onClick={() => setShowGuide(!showGuide)}
                className="btn-secondary"
                style={{ fontSize: '0.8rem', padding: '6px 12px' }}
              >
                <HelpCircle size={14} />
                {showGuide ? 'Hide Dual-Screen Setup' : 'How Dual-Screen Works'}
              </button>
            </div>

            {/* Dual Screen Guide Banner */}
            {showGuide && (
              <div
                style={{
                  background: 'rgba(15, 23, 42, 0.85)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  borderRadius: '12px',
                  padding: '16px 20px',
                  marginBottom: '20px',
                  display: 'flex',
                  gap: '12px',
                  fontSize: '0.9rem',
                  lineHeight: '1.6',
                  color: '#cbd5e1'
                }}
              >
                <Info size={20} className="text-sky-400 shrink-0 mt-0.5" />
                <div>
                  <strong style={{ color: '#ffffff', display: 'block', marginBottom: '4px' }}>
                    How to Host a 2-Screen Show (Projector + Laptop):
                  </strong>
                  1. Open the <strong>Audience Screen</strong> on your projector or living room TV.<br />
                  2. Open the <strong>Host Remote</strong> in another window or on your laptop/phone.<br />
                  3. When you click <em>Reveal</em> or <em>Strike (X)</em> on the Host Remote, the Audience Screen flips and sounds instantly via live browser sync!
                </div>
              </div>
            )}

            <div className="decks-grid">
              {games.map((g) => (
                <div key={g.id} className="deck-item-card">
                  <div className="deck-header-info">
                    <h4 className="deck-name">{g.name}</h4>
                    <span className="deck-badge">{g.rounds.length} ROUNDS</span>
                  </div>

                  <div className="deck-actions-row">
                    <button
                      onClick={() => handlePlayOnAudienceStage(g)}
                      className="deck-action-play"
                      title="Launch onto Audience / TV Screen"
                    >
                      <Tv size={15} /> Play on TV
                    </button>
                    <button
                      onClick={() => handleOpenHostRemote(g)}
                      className="deck-action-host"
                      title="Open Host Controls"
                    >
                      <Sliders size={15} /> Host Deck
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Footer */}
          <footer style={{ textAlign: 'center', padding: '30px 20px', color: '#64748b', fontSize: '0.8rem' }}>
            Family Feud Game Show Simulator • Authentic Steve Harvey Era TV Studio Design • Dual-Screen Ready
          </footer>

        </div>
      )}

      {/* ========================================================
          2. AUDIENCE STAGE VIEW (PUBLIC PROJECTOR SCREEN)
          ======================================================== */}
      {view === 'play' && selectedGame && (
        <GameBoard
          game={selectedGame}
          onBack={() => setView('landing')}
          onOpenHostRemote={() => handleOpenHostWindow(selectedGame.id)}
        />
      )}

      {/* ========================================================
          3. PRIVATE HOST REMOTE VIEW (HOST COCKPIT)
          ======================================================== */}
      {view === 'host' && selectedGame && (
        <HostRemote
          game={selectedGame}
          onBack={() => setView('landing')}
          onOpenPublicBoard={() => handleOpenAudienceWindow(selectedGame.id)}
        />
      )}

      {/* ========================================================
          4. VISUAL BOARD CREATOR VIEW (NO EXCEL NEEDED)
          ======================================================== */}
      {view === 'creator' && (
        <BoardCreator
          onSaveGame={handleSaveGame}
          onPlayGame={(g) => {
            handleSaveGame(g);
            handlePlayOnAudienceStage(g);
          }}
          onBack={() => setView('landing')}
        />
      )}

    </div>
  );
}

export default App;
