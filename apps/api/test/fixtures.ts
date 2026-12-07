import type { GameRow, PuzzleRow } from '../src/games/types.js';

export const answerGame: GameRow = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'The Witcher 3: Wild Hunt',
  releaseDate: '2015-05-19',
  summary:
    'The Witcher 3: Wild Hunt is an open-world action role-playing game. As Geralt, you hunt monsters for coin. Wild Hunt riders are chasing your adopted daughter. A third sentence. A fourth sentence.',
  developers: ['CD Projekt RED'],
  publishers: ['WB Games', 'Bandai Namco Entertainment', 'cdp.pl'],
  genres: ['Role-playing (RPG)', 'Adventure'],
  platforms: [
    'PC (Microsoft Windows)',
    'PlayStation 4',
    'Xbox One',
    'Nintendo Switch',
    'PlayStation 5',
    'Xbox Series X|S',
    'Nintendo Switch 2',
  ],
  themes: ['Action', 'Fantasy', 'Open world'],
  gameModes: ['Single player'],
  perspectives: ['Third person'],
  franchises: ['The Witcher'],
  altNames: ['Witcher III'],
  coverUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big/coaarl.jpg',
  screenshotUrls: [
    'https://images.igdb.com/igdb/image/upload/t_1080p/a.jpg',
    'https://images.igdb.com/igdb/image/upload/t_1080p/b.jpg',
    'https://images.igdb.com/igdb/image/upload/t_1080p/c.jpg',
  ],
};

export const puzzle: PuzzleRow = {
  id: '22222222-2222-4222-8222-222222222222',
  mode: 'clue-master',
  puzzleDate: '2026-12-10',
  game: answerGame,
};

// A different game, used as a wrong guess.
export const otherGameId = '33333333-3333-4333-8333-333333333333';
