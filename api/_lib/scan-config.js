// Prompts e esquemas JSON da leitura de fotos de fim de jogo (Rogue Company / GTA).
import { MAPS, OPERATORS } from '../../src/apps/rogue-tracker/constants.js'

const int = { type: 'integer' }

const roguePlayer = {
  type: 'object',
  additionalProperties: false,
  required: ['name', 'operator', 'elims', 'downs', 'assists', 'revives', 'damage', 'captures'],
  properties: {
    name: { type: 'string' },
    operator: { type: 'string', enum: [...OPERATORS, ''] },
    elims: int,
    downs: int,
    assists: int,
    revives: int,
    damage: int,
    captures: int,
  },
}

const common = {
  confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
  warnings: { type: 'array', items: { type: 'string' } },
}

export const SCAN_KINDS = {
  rogue: {
    maxImages: 1,
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['isScoreboard', 'map', 'team1Rounds', 'team2Rounds', 'team1', 'team2', 'confidence', 'warnings'],
      properties: {
        isScoreboard: { type: 'boolean' },
        map: { type: 'string', enum: MAPS },
        team1Rounds: int,
        team2Rounds: int,
        team1: { type: 'array', items: roguePlayer },
        team2: { type: 'array', items: roguePlayer },
        ...common,
      },
    },
    system: `You read end-of-match scoreboards from the video game Rogue Company (Strikeout mode: 4 vs 4, first team to win 3 rounds) and return them as JSON for a group of friends' stats tracker. The input is usually a phone photo of a computer monitor or TV taken right after the match (expect glare, moiré stripes, perspective, blur, a slightly cropped frame or the desk around the screen), sometimes a screenshot. Read only what is on the screen.

How to read it:
- team1 is the team listed first (top/left) on the scoreboard and team2 is the other. team1Rounds and team2Rounds are the rounds each team won (the big team score); the winner has 3.
- For every player read the name exactly as shown. When a name clearly corresponds to one of the known players (ignore case, clan tags, platform icons and one or two misread characters), return the known spelling instead.
- operator is the character the player used (portrait or name). Pick it from the allowed list, or "" if you cannot tell.
- Stats come from the column headers: ELIMS -> elims, DOWNS -> downs, ASSISTS -> assists, REVIVES -> revives, DAMAGE -> damage, CAPTURES -> captures. Use 0 for a column that is not on the scoreboard. Damage is usually a 3-4 digit number; double-check digits that are easy to confuse (1/7, 3/8, 5/6, 0/8).
- map: choose from the allowed list if the map name appears anywhere, otherwise "Unknown".
- If the image is not a Rogue Company scoreboard, set isScoreboard to false and return empty teams.
- confidence is "high" only when every name and number is clearly legible. List anything you had to guess in warnings, written in short European Portuguese (for example: "Dano do jogador X pouco legível").`,
    userText: ({ players }) =>
      `Known players (use these exact spellings when they match): ${players.length ? players.join(', ') : '(none yet)'}\n\nRead this scoreboard.`,
  },

  gta: {
    maxImages: 6,
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['isRaceResults', 'races', 'players', 'confidence', 'warnings'],
      properties: {
        isRaceResults: { type: 'boolean' },
        races: int,
        players: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['name', 'points'],
            properties: { name: { type: 'string' }, points: { type: 'array', items: int } },
          },
        },
        ...common,
      },
    },
    system: `You read GTA Online race results for a group of friends who run championships (a playlist of several races) and return the points as JSON. The input is one or more phone photos of a computer monitor or TV (expect glare, moiré stripes, perspective or blur), sometimes screenshots. Read only what is on the screen.

How to read it:
- Each image can be the results screen of one race (positions and points) or a playlist leaderboard. Combine all images into one table: one entry per player with the points they scored in each race, in race order. races is the number of races.
- If the images are separate race results, keep them in the order they were given.
- If only cumulative totals are visible (no per-race breakdown), return one value per player (their total), set races to 1 and add a warning saying only totals were readable.
- A player missing from a race scored 0 in that race. Every points array must have exactly races entries.
- For each player read the gamertag exactly as shown. When it clearly corresponds to one of the known players (ignore case and one or two misread characters), return the known spelling.
- If the images are not GTA race results, set isRaceResults to false and return no players.
- confidence is "high" only when every name and number is clearly legible. List anything you had to guess in warnings, written in short European Portuguese.`,
    userText: ({ players, images }) =>
      `Known players (use these exact spellings when they match): ${players.length ? players.join(', ') : '(none yet)'}\n\n${images > 1 ? `There are ${images} images, in order.` : 'There is one image.'} Read the results.`,
  },
}
