import { cardLabel, type Card, type GameEvent, type PlayerId } from '@memory-rummy/engine';

export type LogTone = 'plain' | 'slap' | 'bad' | 'fx' | 'sys';

export interface LogLine {
  text: string;
  tone: LogTone;
}

const EFFECT_NAMES = { peek: 'Peek', spy: 'Spy', swap: 'Swap', gift: 'Gift / Curse' } as const;

const labels = (cards: Card[]) => cards.map(cardLabel).join(' + ');

/** Third-person form of a verb: "keep" → "keeps", "try" → "tries", "match" → "matches". */
function conjugate(verb: string): string {
  if (/[^aeiou]y$/.test(verb)) return verb.slice(0, -1) + 'ies';
  if (/(s|sh|ch|x)$/.test(verb)) return verb + 'es';
  return verb + 's';
}

/**
 * Turns engine events into table-log sentences, written from the point of view
 * of the human player (`viewerId`).
 */
export function describeEvent(
  event: GameEvent,
  viewerId: PlayerId,
  nameOf: (id: PlayerId) => string,
): LogLine | null {
  const isMe = (id: PlayerId) => id === viewerId;
  const subject = (id: PlayerId, verb: string) =>
    isMe(id) ? `You ${verb}` : `${nameOf(id)} ${conjugate(verb)}`;
  const possessive = (id: PlayerId, by?: PlayerId) => {
    if (isMe(id)) return 'your';
    return by === id ? 'their' : `${nameOf(id)}'s`;
  };

  switch (event.type) {
    case 'roundStarted':
      return {
        text: `Round ${event.round}. The starting card is ${cardLabel(event.starter)}. It has no effect.`,
        tone: 'sys',
      };
    case 'playStarted':
      return {
        text: `${isMe(event.firstPlayerId) ? 'You go' : `${nameOf(event.firstPlayerId)} goes`} first.`,
        tone: 'sys',
      };
    case 'drawPileEmpty':
      return {
        text: isMe(event.playerId) ? 'No card to draw.' : `${nameOf(event.playerId)} cannot draw.`,
        tone: 'sys',
      };
    case 'drawPileReshuffled':
      return {
        text: 'The draw pile ran out. The discard pile was shuffled into a new one.',
        tone: 'sys',
      };
    case 'drawnSwapped':
      return {
        text: `${subject(event.playerId, 'keep')} the drawn card in slot ${event.index + 1} and ${
          isMe(event.playerId) ? 'throw' : 'throws'
        } away ${cardLabel(event.discarded)}.`,
        tone: 'plain',
      };
    case 'drawnMatched':
      return {
        text: `${subject(event.playerId, 'match')} the drawn ${cardLabel(event.drawn)} with ${labels(event.cards)}.`,
        tone: 'slap',
      };
    case 'matchFailed':
      return {
        text: `${subject(event.playerId, 'try')} to match ${cardLabel(event.drawn)} with ${labels(
          event.cards,
        )}. Wrong card: they go back unknown, plus 1 penalty card.`,
        tone: 'bad',
      };
    case 'drawnDiscarded':
      return {
        text: `${subject(event.playerId, 'discard')} the drawn ${cardLabel(event.card)}.`,
        tone: 'plain',
      };
    case 'slapped':
      return {
        text: `${subject(event.playerId, 'slap')} ${labels(event.cards)} on the ${cardLabel(event.onto)}!`,
        tone: 'slap',
      };
    case 'falseSlap':
      return {
        text: `${subject(event.playerId, 'false-slap')} ${labels(event.cards)} on the ${cardLabel(
          event.onto,
        )}. They go back unknown, plus 1 penalty card.`,
        tone: 'bad',
      };
    case 'effectStarted':
      return {
        text: `${subject(event.playerId, 'use')} ${EFFECT_NAMES[event.effect]}${
          event.count > 1 ? ` ×${event.count}` : ''
        }.`,
        tone: 'fx',
      };
    case 'peeked':
      return {
        text: `${subject(event.playerId, 'peek')} at ${possessive(event.playerId, event.playerId)} card ${
          event.target.index + 1
        }.`,
        tone: 'fx',
      };
    case 'spied':
      return {
        text: `${subject(event.playerId, 'spy')} on ${possessive(event.target.playerId)} card ${
          event.target.index + 1
        }.`,
        tone: 'fx',
      };
    case 'cardsSwapped':
      return {
        text: `${subject(event.playerId, 'swap')} ${possessive(event.a.playerId, event.playerId)} card ${
          event.a.index + 1
        } with ${possessive(event.b.playerId, event.playerId)} card ${event.b.index + 1}.`,
        tone: 'fx',
      };
    case 'cardMoved':
      return {
        text: `${subject(event.playerId, 'move')} ${possessive(event.from.playerId, event.playerId)} card ${
          event.from.index + 1
        } to ${isMe(event.toPlayerId) ? 'you' : nameOf(event.toPlayerId)}.`,
        tone: 'fx',
      };
    case 'playerOut':
      return {
        text: `${isMe(event.playerId) ? 'You have' : `${nameOf(event.playerId)} has`} no cards left!`,
        tone: 'slap',
      };
    case 'roundEnded': {
      const names = event.result.winners.map((id) => (isMe(id) ? 'You' : nameOf(id)));
      const plural = names.length > 1 || names[0] === 'You';
      return {
        text: `${names.join(' and ')} ${plural ? 'are' : 'is'} out of cards. Round ${event.result.round} is over.`,
        tone: 'slap',
      };
    }
    default:
      return null;
  }
}
