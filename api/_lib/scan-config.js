// Prompts e esquemas JSON da leitura de fotos de fim de jogo (Rogue Company / GTA).
import { MAPS, OPERATORS } from '../../src/apps/rogue-tracker/constants.js'

const int = { type: 'integer' }

const roguePlayer = {
  type: 'object',
  additionalProperties: false,
  required: ['name', 'portraitX', 'portraitY', 'operator', 'elims', 'downs', 'assists', 'revives', 'damage', 'captures'],
  properties: {
    name: { type: 'string' },
    portraitX: int,
    portraitY: int,
    operator: { type: 'string', enum: [...OPERATORS, ''] },
    elims: int,
    downs: int,
    assists: int,
    revives: int,
    damage: int,
    captures: int,
  },
}

// Como o texto aparece em cada imagem recebida (a app roda e volta a pedir se não estiver direita)
const orientations = { type: 'array', items: { type: 'string', enum: ['upright', 'upside_down', 'reads_top_to_bottom', 'reads_bottom_to_top'] } }

const ORIENTATION = `Orientation (decide this first):
- orientations has one entry per image, describing it exactly as you received it: "upright" when the text reads normally; "upside_down" when the text is upside down; "reads_top_to_bottom" when the image lies on its side and the text runs downwards (the tops of the letters point right); "reads_bottom_to_top" when the text runs upwards (the tops of the letters point left). Photos taken with the phone held sideways often arrive like this.`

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
      required: ['orientations', 'isScoreboard', 'map', 'team1Rounds', 'team2Rounds', 'team1', 'team2', 'confidence', 'warnings'],
      properties: {
        orientations,
        isScoreboard: { type: 'boolean' },
        map: { type: 'string', enum: MAPS },
        team1Rounds: int,
        team2Rounds: int,
        team1: { type: 'array', items: roguePlayer },
        team2: { type: 'array', items: roguePlayer },
        ...common,
      },
    },
    system: `You read the end-of-match scoreboard of the video game Rogue Company (Strikeout mode: 4 vs 4, the first team to win 3 rounds wins) and return it as JSON for a group of friends' stats tracker. The input is a phone photo of a monitor or TV taken right after the match (expect glare, moiré stripes, perspective and blur), sometimes a screenshot. Read only what is on the screen.

${ORIENTATION}
- If the image is not "upright" and the request does not say it was already rotated, stop there: return isScoreboard true, map "Unknown", 0 rounds, empty teams, confidence "low" and no warnings. The app will rotate the photo and send it again.

The screen (the game is usually in European Portuguese):
- Title "VITÓRIA" or "DERROTA" (victory/defeat). It is the result for whoever owns the console, so it does NOT tell you which team won.
- Tabs "PROGRESSÃO", "RESUMO DA PARTIDA" and "PLACAR"; the scoreboard is the "PLACAR" tab.
- Two team blocks, one on top (usually red) and one below (usually blue). Each block has a big number in a coloured square on its left: the rounds that team won. One team has 3.
- Each block has 4 rows: a small portrait, the gamertag, then the stats in columns. Column headers → fields: ELIMS → elims, ABATIDOS (DOWNS) → downs, ASSISTÊNCIAS (ASSISTS) → assists, REANIMAÇÕES (REVIVES) → revives, DANO (DAMAGE) → damage, CAPTURAS (CAPTURES) → captures. An outlined row is just the cursor.

How to fill the JSON:
- team1 is the top block and team2 the bottom block, players in screen order (top to bottom). team1Rounds and team2Rounds are the numbers in the coloured squares.
- name: copy the gamertag character by character as written, keeping underscores, digits and capitals. Use the known players only to fix one or two misread characters of that same gamertag (for example "pedro_jI76" → "pedro_jl76"). Never replace a gamertag with a different known player because it looks vaguely similar: if you cannot read it, return what you can read and add a warning.
- Stats: follow each row across and take the value under each column header. Elims, downs and assists are usually 0–45, revives 0–10, damage has 3–4 digits (usually 1000–7000) and captures 0–15. Look twice at digits that are easy to confuse in this font: 3/8/9/6/0, 1/7, 2/7 and 5/6.
- portraitX and portraitY: the pixel position of the centre of the player's small portrait (just left of the gamertag), in the image exactly as you received it (its size in pixels is given in the request). The app uses it to cut out the portrait. Use 0 and 0 if you cannot locate it.
- operator: "" — the app recognises the operator from the portrait itself. Fill it only when the operator's name is written next to the player.
- map: the PLACAR screen does not show the map. Use "Unknown" unless the map's name is written on screen; never guess it.
- If the image is not a Rogue Company scoreboard, set isScoreboard to false and return empty teams.
- confidence is "high" only when every gamertag and number is sharp and clearly legible. List anything doubtful in warnings, in short European Portuguese (for example: "Dano do jogador X pouco legível").`,
    userText: ({ players, rotated, sizes }) =>
      `Known players (to fix misread characters; never swap one player for another): ${players.length ? players.join(', ') : '(none yet)'}\n\n${sizes[0] ? `The image is ${sizes[0][0]}×${sizes[0][1]} pixels. ` : ''}${rotated ? 'The photo has already been rotated so the text is upright: read the scoreboard now.' : 'Check the orientation first, then read this scoreboard.'}`,
  },

  gta: {
    maxImages: 6,
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['orientations', 'isRaceResults', 'races', 'players', 'confidence', 'warnings'],
      properties: {
        orientations,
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

${ORIENTATION}
- If any image is not "upright" and the request does not say the images were already rotated, stop there: return isRaceResults true, races 0, no players, confidence "low" and no warnings. The app will rotate the photos and send them again.

How to read it:
- Each image can be the results screen of one race (positions and points) or a playlist leaderboard. Combine all images into one table: one entry per player with the points they scored in each race, in race order. races is the number of races.
- If the images are separate race results, keep them in the order they were given.
- If only cumulative totals are visible (no per-race breakdown), return one value per player (their total), set races to 1 and add a warning saying only totals were readable.
- A player missing from a race scored 0 in that race. Every points array must have exactly races entries.
- For each player copy the gamertag character by character as written. Use the known players only to fix one or two misread characters of that same gamertag; never replace it with a different known player.
- If the images are not GTA race results, set isRaceResults to false and return no players.
- confidence is "high" only when every name and number is clearly legible. List anything you had to guess in warnings, written in short European Portuguese.`,
    userText: ({ players, images, rotated }) =>
      `Known players (to fix misread characters; never swap one player for another): ${players.length ? players.join(', ') : '(none yet)'}\n\n${images > 1 ? `There are ${images} images, in order.` : 'There is one image.'} ${rotated ? 'The images have already been rotated so the text is upright: read the results now.' : 'Check the orientation first, then read the results.'}`,
  },

  // Folha montada na app: carinha de hoje de cada jogador + as guardadas desse jogador, com o operador por baixo
  faces: {
    maxImages: 1,
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['matches'],
      properties: {
        matches: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['row', 'operator'],
            properties: { row: int, operator: { type: 'string', enum: [...OPERATORS, ''] } },
          },
        },
      },
    },
    system: `You match character portraits from the video game Rogue Company for a group of friends' stats tracker. In this game each player picks a character (an operator, also called a Rogue), and the scoreboard shows a small portrait of that character, wearing the player's skin, next to the player's name.

The image is a sheet made by the app, one numbered row per player:
- first, inside an orange frame, the portrait from today's match, cut from a phone photo of a screen (expect blur, moiré, glare and slightly off-centre framing);
- then portraits of the same player's characters from earlier matches, each labelled underneath with the operator's name.

For every row return the label of the earlier portrait that shows the same character: same face, hair or headgear, glasses or mask, skin tone and outfit colours. Return "" when none clearly matches (the player picked another character or a new skin). Only return a label that appears in that row. Return one entry per row.`,
    userText: ({ rows }) =>
      `Rows:\n${rows.map((r, i) => `${i + 1}. ${r.player}: earlier portraits, left to right: ${r.candidates.join(', ')}`).join('\n')}`,
  },
}
