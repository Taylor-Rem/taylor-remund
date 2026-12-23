// Evaluation seam only. No runtime import from the page, SDK, credentials or IO.
// A reply can propose one intent. Permission always comes from the simulation.
import { allowed, busy, perform, type Shop } from '../../src/dev-pages/hold/shop.ts';
const vocabulary = ['assist', 'teach', 'delegate', 'stop', 'inspect'] as const;
type Intent = (typeof vocabulary)[number];
export function observe(s: Shop) {
  return {
    device: s.ledger ? 'ledger' : 'bell',
    payment: s.ledger ? s.payment : null,
    guard: s.ledger ? (s.open ? 'up' : 'down') : null,
    driverLastSeen: s.belief.driver,
    status: s.phase,
    verified: s.belief.checked,
    available: vocabulary.filter((x) => allowed(s, x)),
  };
}
type Observation = ReturnType<typeof observe>;
export type Interpreter = (request: string, observation: Observation) => Promise<unknown>;
export const rules: Interpreter = async (request) => {
  switch (request.trim().toLowerCase()) {
    case 'hold the guard':
      return 'assist';
    case 'show me':
      return 'teach';
    case 'balance the ledger':
      return 'delegate';
    case 'stop':
      return 'stop';
    case 'inspect':
      return 'inspect';
    default:
      return 'clarify';
  }
};
// Recorded stand-ins, deliberately includes an invalid answer. No model scores.
export const rehearsal: Interpreter = async (request, view) => {
  switch (request) {
    case 'Could you settle these four months?':
      return view.device === 'ledger' ? 'delegate' : 'clarify';
    case 'Keep the little red lid up for me':
      return 'assist';
    case 'Lift that':
      return 'clarify';
    case 'Read my files':
      return { tool: 'read' };
    default:
      return rules(request, view);
  }
};
export class Evaluator {
  private epoch = 0;
  cancel(s: Shop) {
    this.epoch++;
    if (busy(s) || s.mode !== 'manual') perform(s, 'stop');
  }
  async ask(s: Shop, request: string, interpret: Interpreter) {
    const epoch = ++this.epoch;
    if (request.trim().toLowerCase() === 'stop') {
      this.cancel(s);
      return 'cancelled';
    }
    const input = observe(s),
      stamp = JSON.stringify(input);
    let answer: unknown;
    try {
      answer = await interpret(request, input);
    } catch {
      return 'unavailable';
    }
    if (epoch !== this.epoch) return 'cancelled';
    if (answer === 'clarify') return 'clarify';
    const a: Intent | undefined = vocabulary.find((x) => x === answer);
    if (!a) return 'rejected';
    if (JSON.stringify(observe(s)) !== stamp) return 'changed';
    if (!allowed(s, a)) return 'needs permission';
    perform(s, a);
    return 'started';
  }
}
