/** Star rules for finished learning and game milestones (plan 05, chapter 3). Pure data: no state, no clock.
 *  The server alone decides stars from this table; a client only says "this happened" with `earn/claim`. */
export type EarnRuleId =
  | 'english-session' | 'math-set' | 'dictation-set' | 'ai-talk'
  | 'phonics-unit' | 'level-up' | 'phonics-stage' | 'weekly-3days'
  | 'game-island';
export interface EarnRule {
  id: EarnRuleId; icon: string;
  /** Guardian-facing name of what the child did. */
  title: string;
  /** Sentence used in the praise letter and the ledger. */
  praise: string;
  /** Which family payout mode applies: `learningMode` or `gameMode`. */
  source: 'learning' | 'game';
  /** Stars when a guardian turns the rule on without changing the number, and the most they can set. */
  stars: number; maxStars: number;
  /** Stars shown on the finish screen right away; the rest waits for a guardian's praise. 'all' = everything now. */
  now: number | 'all';
  /** Paid claims per Korean day; null = no daily limit. */
  perDay: number | null;
  /** true: one key (unit, level, quest, island, week) is judged once, forever. */
  once: boolean;
  /** Counts as a day of study for the weekly goal. */
  study: boolean;
  /** Raised by the server itself; a client cannot claim it. */
  server?: true;
}
export const EARN_RULES: readonly EarnRule[] = [
  {id:'english-session',icon:'🔤',title:'영어 한 회차 완료',praise:'영어 한 회차를 끝까지 해냈어요',source:'learning',stars:1,maxStars:3,now:'all',perDay:2,once:false,study:true},
  {id:'math-set',icon:'🔢',title:'수학 한 세트 완료',praise:'수학 한 세트를 끝까지 해냈어요',source:'learning',stars:1,maxStars:3,now:'all',perDay:2,once:false,study:true},
  {id:'dictation-set',icon:'✏️',title:'받아쓰기 한 세트 완료',praise:'받아쓰기 한 세트를 끝까지 해냈어요',source:'learning',stars:1,maxStars:3,now:'all',perDay:2,once:false,study:true},
  {id:'ai-talk',icon:'💬',title:'AI 톡 한 번 끝내기',praise:'AI 톡을 끝까지 해냈어요',source:'learning',stars:1,maxStars:3,now:'all',perDay:1,once:false,study:true},
  {id:'phonics-unit',icon:'🏅',title:'파닉스 단원 숙달',praise:'파닉스 단원을 익혔어요',source:'learning',stars:3,maxStars:5,now:1,perDay:null,once:true,study:false},
  {id:'level-up',icon:'📈',title:'계산·추론 단계 상승',praise:'한 단계 올라갔어요',source:'learning',stars:3,maxStars:5,now:1,perDay:null,once:true,study:false},
  {id:'phonics-stage',icon:'🏆',title:'파닉스 구간 완주',praise:'파닉스 한 구간을 끝까지 마쳤어요',source:'learning',stars:10,maxStars:20,now:0,perDay:null,once:true,study:false},
  {id:'weekly-3days',icon:'📅',title:'이번 주 학습 3일 채우기',praise:'이번 주에 3일이나 배웠어요',source:'learning',stars:3,maxStars:5,now:'all',perDay:null,once:true,study:false,server:true},
  // Game quests are not here: the island game reports them with its own `game/quest-clear` action.
  {id:'game-island',icon:'🏝️',title:'게임 새 섬 열기',praise:'새 섬을 열었어요',source:'game',stars:5,maxStars:10,now:0,perDay:null,once:true,study:false},
];
export const WEEKLY_RULE: EarnRuleId = 'weekly-3days';
export const WEEKLY_DAYS = 3;
/** Records of everyday rules older than this are dropped; the letters and the ledger keep the history. */
export const CLAIM_KEEP_DAYS = 35;
export function earnRule(id: unknown): EarnRule | undefined { return EARN_RULES.find(rule => rule.id === id); }
/** Stars shown right away and stars that wait for a guardian, for a rule set to `stars`. */
export function splitStars(rule: EarnRule, stars: number): {now: number; later: number} {
  const now = rule.now === 'all' ? stars : Math.min(rule.now, stars);
  return {now, later: stars - now};
}
