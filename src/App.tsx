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
  Film,
  Sparkles,
  Info,
  Clapperboard,
  Star
} from 'lucide-react';
import './App.css';

// Import the CineFeud game data from the Excel sheet
import cineFuedData from './data/cinefeud-game.json';

// Type assertion for imported JSON
const CINEFEUD_GAME: Game = cineFuedData as Game;

function App() {
  const [view, setView] = useState<'landing' | 'play' | 'host' | 'creator'>('landing');
  const [games, setGames] = useState<Game[]>([]);
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  // Load games — always include CineFeud as the primary game
  useEffect(() => {
    // Always use the CineFeud game as first/default
    const saved = localStorage.getItem('family_feud_games');
    let loadedGames: Game[] = [CINEFEUD_GAME];

    if (saved) {
      try {
        const parsed: Game[] = JSON.parse(saved);
        // Keep CineFeud as first, add any other custom games (excluding old cinefeud id)
        const others = parsed.filter(g => g.id !== 'cinefeud-vitsion');
        loadedGames = [CINEFEUD_GAME, ...others];
      } catch (e) {
        console.error('Failed to parse saved games', e);
      }
    }

    // Always persist updated list
    localStorage.setItem('family_feud_games', JSON.stringify(loadedGames));
    setGames(loadedGames);

    // Check URL parameters for direct multi-screen launches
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
      updated = [...games, gameToSave];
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

  const handleOpenAudienceWindow = (gameId: string) => {
    const url = `${window.location.origin}${window.location.pathname}?view=play&gameId=${gameId}`;
    window.open(url, 'FeudPublicBoard', 'width=1280,height=800');
  };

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
                <Clapperboard size={22} />
              </div>
              <span className="lobby-brand-text">VITSION'S CINEFEUD</span>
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

          {/* Hero Section */}
          <header className="lobby-hero">
            <div className="lobby-badge-strip">
              <Sparkles size={14} /> CINEMA-THEMED LIVE GAME SHOW
            </div>

            <div className="cinefeud-hero-logo">
              <div className="cinefeud-vitsion-sub">VITSION'S</div>
              <h1 className="feud-marquee-title cinefeud-title">
                CINEFEUD
              </h1>
              <div className="cinefeud-stars-row">
                <Star size={14} fill="currentColor" />
                <Star size={14} fill="currentColor" />
                <Star size={14} fill="currentColor" />
                <span className="cinefeud-tagline">THE ULTIMATE CINEMA SURVEY SHOWDOWN</span>
                <Star size={14} fill="currentColor" />
                <Star size={14} fill="currentColor" />
                <Star size={14} fill="currentColor" />
              </div>
            </div>

            <p className="lobby-hero-desc">
              How well do you know your movies? 21 cinematic rounds loaded from the master survey sheet — covering Kollywood, Bollywood, Hollywood and beyond!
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
                  Full-screen cinematic studio set for your TV or Projector. Shows the iconic board, question, scores, and buzzers. <strong>Zero spoilers for the audience!</strong>
                </p>
              </div>

              <button
                onClick={() => handlePlayOnAudienceStage(games[0] || CINEFEUD_GAME)}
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
                onClick={() => handleOpenHostRemote(games[0] || CINEFEUD_GAME)}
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
                  Build your own custom survey decks with questions and answers. <strong>No Excel needed!</strong> Includes ready-to-use party templates.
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
              <h3 className="section-title">
                <Film size={18} style={{ display: 'inline', marginRight: '8px', verticalAlign: 'middle' }} />
                Available Survey Decks ({games.length})
              </h3>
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
                <div key={g.id} className={`deck-item-card ${g.id === 'cinefeud-vitsion' ? 'deck-item-featured' : ''}`}>
                  <div className="deck-header-info">
                    <h4 className="deck-name">
                      {g.id === 'cinefeud-vitsion' && <Film size={15} style={{ display: 'inline', marginRight: '6px', color: '#fbbf24' }} />}
                      {g.name}
                    </h4>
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
          <footer style={{ textAlign: 'center', padding: '30px 20px', color: '#64748b', fontSize: '0.8rem', fontFamily: "'Rajdhani', sans-serif", letterSpacing: '0.1em' }}>
            VITSION'S CINEFEUD • Cinema Survey Game Show • Powered by Real Survey Data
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
