/** Pure, shared business rules. No database, UI, clock, or global randomness. */
import {applyLearningAction,type LearningAction,type LearningState} from './learning.ts';
import {applyLearningLabAction,type LearningLabAction,type LearningLabState} from './learning-lab.ts';
import {LAB_CATALOG} from './learning-lab-content.ts';
import {EARN_RULES,WEEKLY_RULE,WEEKLY_DAYS,CLAIM_KEEP_DAYS,earnRule,splitStars,type EarnRule,type EarnRuleId} from './earn-rules.ts';
export {EARN_RULES,WEEKLY_DAYS,earnRule,splitStars,type EarnRule,type EarnRuleId} from './earn-rules.ts';
import {applyEnglishAction,type EnglishAction,type EnglishState} from './english.ts';
export type Role = 'admin' | 'giver' | 'child';
export interface Actor { id: string; name: string; role: Role }
export interface Reward {
  id: string; title: string; description: string; icon: string;
  cost: number; stock: number | null; active: boolean; shop: boolean; gacha: boolean; version: number; durationMinutes?: number | null;
}
export interface Box { title: string; cost: number; dailyLimit: number; version: number; items: { rewardId: string; weight: number }[] }
export interface Praise { id: string; actorId: string; actorName: string; stars: number; category: string; reason: string; createdAt: string; praiseDate?: string; reversed: boolean; ruleId?: string; learningRunId?: string; auto?: boolean; gameChapterId?: string; earnClaimId?: string }
export interface Ledger { id: string; kind: 'praise' | 'reversal' | 'purchase' | 'draw' | 'grant' | 'gift' | 'revoke'; delta: number; balance: number; reason: string; actorId: string; actorName: string; createdAt: string; refId: string }
export type CouponStatus = 'available' | 'requested' | 'approved' | 'used' | 'revoked';
export interface CouponUsage { id: string; minutes: number; usedAt: string; actorId: string; actorName: string }
export interface Coupon { durationMinutes?: number | null; remainingMinutes?: number; requestedMinutes?: number; usageVersion?: number; usageHistory?: CouponUsage[]; id: string; rewardId: string; title: string; description: string; icon: string; source: 'shop' | 'draw' | 'gift'; grantedById?: string; grantedByName?: string; grantReason?: string; stockConsumed?: boolean; status: CouponStatus; createdAt: string; requestedAt?: string; approvedAt?: string; usedAt?: string; note?: string; revokedAt?: string; revokedBy?: string; revokeReason?: string }
export interface Draw { id: string; cost: number; couponId: string; rewardId: string; boxTitle: string; day: string; createdAt: string; odds: { rewardId: string; title: string; probability: number }[] }
export interface PraiseRule {id:string;title:string;description:string;icon:string;stars:number;dailyLimit:number;active:boolean;featured:boolean;version:number;deleted?:boolean;deletedAt?:string}
export type EarnMode = 'instant' | 'confirm';
/** Guardian rules for stars earned by playing and learning. Every default pays nothing automatically. */
export interface EarnSettings { gameMenu: boolean; chapterStars: number; gameMode: EarnMode; learningMode: EarnMode; dailyCap: number; version: number; rules?: Partial<Record<EarnRuleId, EarnRuleSetting>> }
/** A guardian's choice for one rule of earn-rules.ts. A rule nobody saved is off. */
export interface EarnRuleSetting { on: boolean; stars: number }
/** One judged `earn/claim`. A rule that splits its stars leaves two records with the same key: 'now' and 'later'. */
export interface EarnClaim { id: string; ruleId: EarnRuleId; key: string; label?: string; part: 'now' | 'later'; stars: number; status: 'paid' | 'pending' | 'dismissed' | 'none'; day: string; createdAt: string; praiseId?: string }
export interface EarnOutcome { status: 'paid' | 'pending' | 'none'; stars: number; later?: number; weekly?: {status: 'paid' | 'pending'; stars: number} }
export interface GameAward { id: string; chapterId: string; stars: number; status: 'paid' | 'pending' | 'dismissed' | 'none'; day: string; createdAt: string; praiseId?: string }
export interface State {
  schema: 1; familyName: string; childName: string; balance: number; lifetimeEarned: number; goalRewardId: string | null;
  praiseRules?: PraiseRule[]; praiseRulesVersion?: number; readPraiseIds?: string[]; gachaEnabled?: boolean; learning?: LearningState; learningLab?: LearningLabState; english?: EnglishState; earn?: EarnSettings; gameAwards?: GameAward[]; earnClaims?: EarnClaim[];
  rewards: Reward[]; box: Box; praises: Praise[]; ledger: Ledger[]; inventory: Coupon[]; draws: Draw[];
}
export type Action =
  | LearningAction
  | LearningLabAction
  | EnglishAction
  | {type:'rule/save';rule:Omit<PraiseRule,'version'>&{version?:number}}
  | {type:'rule/delete';ruleId:string;version:number;listVersion:number}
  | {type:'rule/reorder';ruleIds:string[];version:number}
  | {type:'praise/rule';ruleId:string;version:number;praiseDate?:string}
  | {type:'letters/read';ids:string[]}
  | {type:'stars/reverse';id:string;reason:string}
  | {type:'coupon/revoke';id:string;reason:string;usageVersion?:number}
  | {type:'coupon/use-direct';id:string;minutes?:number;usageVersion?:number}
  | {type: 'stars/grant'; stars: number; reason: string}
  | {type: 'reward/grant'; rewardId: string; version: number; reason: string; quantity?: number; minutes?: number}
  | {type: 'praise/give'; stars: number; category: string; reason: string; praiseDate?: string}
  | {type: 'praise/reverse'; id: string; reason: string}
  | {type: 'reward/save'; reward: Omit<Reward, 'version'> & {version?: number}}
  | {type: 'box/save'; box: Omit<Box, 'version'>}
  | {type: 'gacha/set-enabled'; enabled: boolean}
  | {type: 'earn/save-settings'; settings: Omit<EarnSettings, 'version'>; version: number}
  | {type: 'game/chapter-clear'; chapterId: string}
  | {type: 'game/quest-clear'; questId: string}
  | {type: 'earn/confirm' | 'earn/dismiss'; awardId: string; note?: string}
  | {type: 'earn/save-rules'; rules: Partial<Record<EarnRuleId, EarnRuleSetting>>; version: number}
  | {type: 'earn/claim'; ruleId: EarnRuleId; key: string; label?: string}
  | {type: 'spend/shop'; rewardId: string; version: number}
  | {type: 'spend/draw'; quote: string}
  | {type: 'coupon/request' | 'coupon/cancel' | 'coupon/approve' | 'coupon/reject' | 'coupon/use'; id: string; note?: string; minutes?: number; usageVersion?: number}
  | {type: 'goal/set'; rewardId: string}
  | {type: 'profile/save'; familyName: string; childName: string};
export interface Context { actor: Actor; now: string; newId: () => string; random: () => number }
export interface Result { message: string; coupon?: Coupon; praiseId?: string; learningRunId?: string; coachReservationId?: string; earn?: {status: GameAward['status']; stars: number; later?: number; weekly?: {status: 'paid' | 'pending'; stars: number}} }
export interface Transition { state: State; result: Result }
export class DomainError extends Error {
  constructor(public code: string, message: string) { super(message); this.name = 'DomainError'; }
}
function fail(code: string, message: string): never { throw new DomainError(code, message); }
function text(value: unknown, label: string, max: number, optional = false): string {
  if (typeof value !== 'string' || (!optional && !value.trim()) || value.trim().length > max)
    fail('INVALID_INPUT', `${label}을(를) ${max}자 이내로 입력해 주세요.`);
  return value.trim();
}
function integer(value: unknown, min: number, max: number, message: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) fail('INVALID_INPUT', message);
}
function allow(actor: Actor, roles: Role[]) {
  if (!actor || !roles.includes(actor.role)) fail('FORBIDDEN', '이 작업을 할 권한이 없어요. 보호자에게 요청해 주세요.');
}
const hasOwn = (value: object, key: PropertyKey): boolean => Object.prototype.hasOwnProperty.call(value, key);
const validDuration = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 && value <= 1440;
/** Infer only one clear whole-minute Korean duration, with an optional hour + minute pair. */
export function durationFromTitle(title: string): number | null {
  if (typeof title !== 'string' || /\d\s*초/.test(title) || /(?:시간|분)\s*반/.test(title)) return null;
  const matches = [...title.matchAll(/([+\-−]?\s*\d+(?:[.,]\d+)?)\s*(시간|분)/g)];
  if (matches.length < 1 || matches.length > 2) return null;
  for (const match of matches) {
    const before = title.slice(0, match.index);
    const after = title.slice(match.index! + match[0].length);
    if (!/^\s*\d+$/.test(match[1]!) || /(?:[\d.,+\-−~～/]|\d[eE]|0[xXbBoO])\s*$/.test(before) || /^\s*[~～/]/.test(after)) return null;
  }
  const first = matches[0]!;
  let minutes = Number(first[1]) * (first[2] === '시간' ? 60 : 1);
  if (matches.length === 2) {
    const second = matches[1]!;
    if (first[2] !== '시간' || second[2] !== '분' || Number(first[1]) < 1 || Number(second[1]) >= 60 ||
      title.slice(first.index! + first[0].length, second.index).trim()) return null;
    minutes += Number(second[1]);
  }
  return validDuration(minutes) ? minutes : null;
}
export function rewardDuration(reward: Reward): number | null {
  return hasOwn(reward, 'durationMinutes') ? validDuration(reward.durationMinutes) ? reward.durationMinutes : null : durationFromTitle(reward.title);
}
export interface CouponTime { totalMinutes: number; remainingMinutes: number; requestedMinutes: number | null; usageVersion: number; usageHistory: CouponUsage[] }
/** Pure legacy normalization uses the issued coupon title, never the mutable reward. */
export function couponTime(coupon: Coupon): CouponTime | null {
  const totalMinutes = hasOwn(coupon, 'durationMinutes') ? validDuration(coupon.durationMinutes) ? coupon.durationMinutes : null : durationFromTitle(coupon.title);
  if (totalMinutes === null) return null;
  const terminal = coupon.status === 'used' || coupon.status === 'revoked';
  const remainingMinutes = terminal ? 0 : coupon.remainingMinutes === undefined ? totalMinutes :
    Number.isSafeInteger(coupon.remainingMinutes) && coupon.remainingMinutes >= 0 && coupon.remainingMinutes <= totalMinutes ? coupon.remainingMinutes : 0;
  const pending = coupon.status === 'requested' || coupon.status === 'approved';
  const requestedMinutes = pending ? coupon.requestedMinutes === undefined ? remainingMinutes :
    validDuration(coupon.requestedMinutes) && coupon.requestedMinutes <= remainingMinutes ? coupon.requestedMinutes : null : null;
  return {totalMinutes, remainingMinutes, requestedMinutes,
    usageVersion: Number.isSafeInteger(coupon.usageVersion) && coupon.usageVersion! >= 0 ? coupon.usageVersion! : 0,
    usageHistory: (coupon.usageHistory ?? []).map(usage => ({...usage}))};
}
function captureTime(coupon: Coupon, time: CouponTime, version: unknown): void {
  if (typeof version !== 'number' || !Number.isSafeInteger(version) || version !== time.usageVersion || time.usageVersion >= Number.MAX_SAFE_INTEGER)
    fail('QUOTE_CHANGED', '쿠폰 사용 내역이 바뀌었어요. 새로고침한 뒤 최신 내용을 확인해 주세요.');
  coupon.durationMinutes = time.totalMinutes;
  coupon.remainingMinutes = time.remainingMinutes;
  coupon.requestedMinutes = time.requestedMinutes ?? undefined;
  coupon.usageHistory = time.usageHistory;
  coupon.usageVersion = time.usageVersion + 1;
}
export function dayKey(time: string): string {
  const ms = new Date(time).getTime();
  if (!Number.isFinite(ms)) fail('INVALID_TIME', '날짜를 확인해 주세요.');
  return new Date(ms + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
/** MazeMath chapter order → title. Must match the published game (tests/earn-domain.test.mjs compares them). */
export const GAME_CHAPTERS: readonly string[] = ['광산 입구','용암 제련소','하늘 창고','수정 회로 연구소','별빛 코어 타워','초록 물레방아 숲','얼음 기계 동굴','사막 태양 발전소','구름 시계 공방','별빛 세계수 성채','이끼 다리 숲','추와 도르래 광산','멈춤 시계 공방','바람개비 하늘길','기계 세계수 정상'];
export const AUTO_SENDER = '칭찬 별나라';
/** 모모의 블록 섬: quests (q) and typing-workshop stages (t) that can earn stars, once each.
 *  Must match the published game (tests/island-server.test.mjs compares them with games/island). */
export const ISLAND_QUESTS: Readonly<Record<string, string>> = {
  'island-q01':'나무를 캐자','island-q02':'나무 곡괭이 만들기','island-q03':'돌을 캐자','island-q04':'다리를 놓자','island-q05':'돌 곡괭이 만들기','island-q06':'모모의 집 짓기',
  'island-q07':'집 지킬 준비','island-q08':'첫 밤 지키기','island-q09':'집 키우기 · 곁방','island-q10':'집 키우기 · 2층','island-q11':'집 키우기 · 공방 탑','island-q12':'대장 콩콩이 달래기',
  'island-t01':'타자 공방 · 기본 자리 · 왼손','island-t02':'타자 공방 · 기본 자리 · 오른손','island-t03':'타자 공방 · 윗줄','island-t04':'타자 공방 · 아랫줄','island-t05':'타자 공방 · 받침 낱말','island-t06':'타자 공방 · 윗글쇠 글자','island-t07':'타자 공방 · 짧은 문장',
};
/** Island quests paid without a guardian per Korean day (plan 05); later ones wait in "확인할 별". */
export const ISLAND_QUESTS_PER_DAY = 3;
function islandQuest(id: unknown): string {
  const title = typeof id === 'string' && Object.hasOwn(ISLAND_QUESTS, id) ? ISLAND_QUESTS[id] : undefined;
  if (!title) fail('INVALID_INPUT', '블록 섬 퀘스트를 확인해 주세요.');
  return title;
}
/** What a game award was for, in the guardian's words. Covers both games. */
export function gameAwardTitle(award: Pick<GameAward, 'chapterId'>): string {
  if (award.chapterId.startsWith('island-')) return `블록 섬 「${ISLAND_QUESTS[award.chapterId] ?? ''}」`;
  const order = Number(award.chapterId.slice(-2));
  return `모험 ${order}장 「${GAME_CHAPTERS[order - 1] ?? ''}」`;
}
function chapterOrder(id: unknown): number {
  const match = typeof id === 'string' ? /^chapter-(\d{2})$/.exec(id) : null, order = match ? Number(match[1]) : 0;
  if (order < 1 || order > GAME_CHAPTERS.length) fail('INVALID_INPUT', '모험 챕터를 확인해 주세요.');
  return order;
}
/** Legacy families get settings that change nothing: menu hidden, no game stars, every payout waits for a guardian. */
export function earnFor(state: State): EarnSettings {
  return state.earn ?? {gameMenu: false, chapterStars: 0, gameMode: 'confirm', learningMode: 'confirm', dailyCap: 5, version: 0};
}
/** Stars paid without a guardian on the Korean day of `now`; reversed payouts free their share again. */
export function autoPaidOn(state: State, day: string): number {
  return state.praises.reduce((n, p) => p.auto === true && !p.reversed && dayKey(p.createdAt) === day ? n + p.stars : n, 0);
}
export function autoRemaining(state: State, now: string): number { return Math.max(0, earnFor(state).dailyCap - autoPaidOn(state, dayKey(now))); }
/** One decision for both sources. Over the daily cap nothing is lost: it waits for a guardian. */
export function earnDecision(state: State, stars: number, mode: EarnMode, now: string): 'none' | 'pending' | 'paid' {
  if (stars < 1) return 'none';
  if (mode !== 'instant') return 'pending';
  return stars <= autoRemaining(state, now) ? 'paid' : 'pending';
}
export function pendingGameAwards(state: State): GameAward[] { return (state.gameAwards ?? []).filter(a => a.status === 'pending'); }
function payGame(s: State, ctx: Context, award: GameAward, auto: boolean): string {
  const reason = award.chapterId.startsWith('island-')
    ? `모모의 블록 섬 「${islandQuest(award.chapterId)}」을(를) 해냈어요`
    : `모모의 공방 모험 ${chapterOrder(award.chapterId)}장 「${GAME_CHAPTERS[chapterOrder(award.chapterId) - 1]}」을 처음 끝냈어요`;
  const praise: Praise = {id: ctx.newId(), actorId: ctx.actor.id, actorName: auto ? AUTO_SENDER : ctx.actor.name, stars: award.stars, category: '게임 모험', reason, createdAt: ctx.now, reversed: false, gameChapterId: award.chapterId, ...(auto ? {auto: true} : {})};
  appendLedger(s, ctx, 'praise', award.stars, reason, praise.id);
  s.praises.push(praise); s.lifetimeEarned += award.stars;
  award.status = 'paid'; award.praiseId = praise.id;
  return praise.id;
}
/** The guardian's setting for a rule; anything unsaved or unreadable is off with the table's star count. */
export function earnRuleFor(state: State, id: EarnRuleId): EarnRuleSetting {
  const rule = earnRule(id), saved = earnFor(state).rules?.[id];
  if (!rule) fail('INVALID_INPUT', '별 규칙을 확인해 주세요.');
  return saved && typeof saved.on === 'boolean' && Number.isSafeInteger(saved.stars) && saved.stars >= 1 && saved.stars <= rule.maxStars ? {on: saved.on, stars: saved.stars} : {on: false, stars: rule.stars};
}
/** Once a guardian has saved the rule table, it alone decides learning stars; before that the older per-opening numbers stay. */
export function usesEarnRules(state: State): boolean { return earnFor(state).rules !== undefined; }
const LAB_RULE: Record<string, EarnRuleId> = {english: 'english-session', math: 'math-set', korean: 'dictation-set'};
/** Paid-or-waiting finishes of a rule on one Korean day: its claims plus the learning-lab runs of the same subject. */
export function earnUsedOn(state: State, id: EarnRuleId, day: string): number {
  const claims = (state.earnClaims ?? []).filter(c => c.ruleId === id && c.day === day && c.part === 'now' && c.status !== 'none').length;
  const runs = usesEarnRules(state) ? (state.learningLab?.runs ?? []).filter(run => run.day === day && run.stars > 0 && LAB_RULE[LAB_CATALOG.find(l => l.id === run.lessonId)?.subject ?? ''] === id).length : 0;
  return claims + runs;
}
/** Stars for a finished learning-lab run of `subject`, or null while the family has not saved the rule table. */
export function labRuleStars(state: State, subject: string, day: string): number | null {
  const id = LAB_RULE[subject];
  if (!usesEarnRules(state) || !id) return null;
  const rule = earnRule(id)!, setting = earnRuleFor(state, id);
  return setting.on && (rule.perDay === null || earnUsedOn(state, id, day) < rule.perDay) ? setting.stars : 0;
}
export function pendingEarnClaims(state: State): EarnClaim[] { return (state.earnClaims ?? []).filter(c => c.status === 'pending'); }
/** Monday of the Korean week that holds `day` (YYYY-MM-DD). */
export function weekStart(day: string): string {
  const date = new Date(`${day}T00:00:00.000Z`);
  return new Date(date.getTime() - (date.getUTCDay() + 6) % 7 * 86400000).toISOString().slice(0, 10);
}
/** Days of this Korean week with a finished session: claims of study rules and child runs of the learning lab. */
export function studyDaysThisWeek(state: State, now: string): string[] {
  const today = dayKey(now), start = weekStart(today), days = new Set<string>();
  for (const claim of state.earnClaims ?? []) if (earnRule(claim.ruleId)?.study && claim.day >= start && claim.day <= today) days.add(claim.day);
  for (const run of state.learningLab?.runs ?? []) if (run.day >= start && run.day <= today) days.add(run.day);
  return [...days].sort();
}
/** What a finish screen can promise before the child starts: nothing is recorded. */
export function earnPreview(state: State, id: EarnRuleId, now: string): {on: boolean; now: number; later: number; instant: boolean; leftToday: number | null} {
  const rule = earnRule(id), setting = earnRuleFor(state, id), day = dayKey(now);
  const used = earnUsedOn(state, id, day);
  const leftToday = rule!.perDay === null ? null : Math.max(0, rule!.perDay - used);
  if (!setting.on || leftToday === 0) return {on: setting.on, now: 0, later: 0, instant: false, leftToday};
  const split = splitStars(rule!, setting.stars), mode = rule!.source === 'game' ? earnFor(state).gameMode : earnFor(state).learningMode;
  return {on: true, ...split, instant: split.now > 0 && earnDecision(state, split.now, mode, now) === 'paid', leftToday};
}
function payClaim(s: State, ctx: Context, claim: EarnClaim, auto: boolean, note = ''): string {
  const rule = earnRule(claim.ruleId)!;
  const reason = `${rule.praise}${claim.label ? ` (${claim.label})` : ''}${note ? ` · ${note}` : ''}`;
  const praise: Praise = {id: ctx.newId(), actorId: ctx.actor.id, actorName: auto ? AUTO_SENDER : ctx.actor.name, stars: claim.stars, category: rule.source === 'game' ? '게임 모험' : '학습 노력', reason, createdAt: ctx.now, reversed: false, earnClaimId: claim.id, ...(auto ? {auto: true} : {})};
  appendLedger(s, ctx, 'praise', claim.stars, reason, praise.id);
  s.praises.push(praise); s.lifetimeEarned += claim.stars;
  claim.status = 'paid'; claim.praiseId = praise.id;
  return praise.id;
}
function outcomeOf(records: EarnClaim[]): EarnOutcome {
  const visible = (c: EarnClaim): 'paid' | 'pending' | 'none' => c.status === 'dismissed' ? 'none' : c.status;
  const first = records.find(c => c.part === 'now'), later = records.find(c => c.part === 'later');
  if (!first) return later ? {status: visible(later), stars: later.stars} : {status: 'none', stars: 0};
  return {status: visible(first), stars: first.stars, ...(later && later.status === 'pending' ? {later: later.stars} : {})};
}
/** Judges one finished thing exactly once, with the settings of that moment. Resends change nothing. */
function claimEarn(s: State, ctx: Context, rule: EarnRule, key: string, label: string): EarnOutcome {
  const all = s.earnClaims ?? [], known = all.filter(c => c.ruleId === rule.id && c.key === key);
  if (known.length) return outcomeOf(known);
  const day = dayKey(ctx.now), setting = earnRuleFor(s, rule.id);
  const usedToday = earnUsedOn(s, rule.id, day);
  const stars = setting.on && (rule.perDay === null || usedToday < rule.perDay) ? setting.stars : 0;
  const split = splitStars(rule, stars), mode = rule.source === 'game' ? earnFor(s).gameMode : earnFor(s).learningMode;
  const base = {ruleId: rule.id, key, ...(label ? {label} : {}), day, createdAt: ctx.now};
  const records: EarnClaim[] = [];
  if (split.now > 0 || split.later < 1) {
    const claim: EarnClaim = {...base, id: ctx.newId(), part: 'now', stars: split.now, status: 'none'};
    const decision = earnDecision(s, split.now, mode, ctx.now);
    if (decision === 'paid') payClaim(s, ctx, claim, true); else claim.status = decision;
    records.push(claim);
  }
  if (split.later > 0) records.push({...base, id: ctx.newId(), part: 'later', stars: split.later, status: 'pending'});
  const cutoff = dayKey(new Date(new Date(ctx.now).getTime() - CLAIM_KEEP_DAYS * 86400000).toISOString());
  s.earnClaims = [...all.filter(c => c.status === 'pending' || c.day >= cutoff || (earnRule(c.ruleId)?.once === true && c.ruleId !== WEEKLY_RULE)), ...records];
  return outcomeOf(records);
}
/** "3 days this week" is filled, never lost: the server raises it once per week on the day it is reached. */
function claimWeekly(s: State, ctx: Context): EarnOutcome['weekly'] {
  const rule = earnRule(WEEKLY_RULE)!, week = weekStart(dayKey(ctx.now));
  if (!earnRuleFor(s, rule.id).on || studyDaysThisWeek(s, ctx.now).length < WEEKLY_DAYS || (s.earnClaims ?? []).some(c => c.ruleId === rule.id && c.key === week)) return undefined;
  const outcome = claimEarn(s, ctx, rule, week, '');
  return outcome.status === 'none' ? undefined : {status: outcome.status, stars: outcome.stars};
}
function earnMessage(done: string, o: EarnOutcome): string {
  const parts = [done];
  if (o.status === 'paid') parts.push(`별 ${o.stars}개를 받았어요!`);
  else if (o.status === 'pending') parts.push(`별 ${o.stars}개는 보호자가 확인해 줄 거예요.`);
  if (o.later) parts.push(`별 ${o.later}개는 엄마 아빠의 칭찬과 함께 와요.`);
  if (o.weekly) parts.push(o.weekly.status === 'paid' ? `이번 주 ${WEEKLY_DAYS}일을 채워서 별 ${o.weekly.stars}개를 더 받았어요!` : `이번 주 ${WEEKLY_DAYS}일을 채웠어요. 별 ${o.weekly.stars}개는 보호자가 확인해 줄 거예요.`);
  return parts.join(' ');
}
/** Drawing stays hidden for legacy families until a guardian explicitly enables it. */
export function isGachaEnabled(state: State): boolean { return state.gachaEnabled === true; }
export function poolFor(state: State) {
  const items = state.box.items.flatMap(item => {
    const reward = state.rewards.find(r => r.id === item.rewardId);
    return reward && reward.active && reward.gacha && (reward.stock === null || reward.stock > 0) && item.weight > 0 ? [{reward, weight: item.weight}] : [];
  });
  const total = items.reduce((n, i) => n + i.weight, 0);
  return items.map(i => ({...i, probability: i.weight / total * 100}));
}
/** Quote changes when the displayed effective pool or configured terms change. */
export function drawQuote(state: State): string {
  return JSON.stringify({version: state.box.version, cost: state.box.cost, dailyLimit: state.box.dailyLimit,
    pool: poolFor(state).map(i => [i.reward.id, i.reward.version, i.weight])});
}
export function drawsToday(state: State, now = new Date().toISOString()): number { return state.draws.filter(d => d.day === dayKey(now)).length; }
export function validateReward(r: unknown, existing?: Reward): Reward {
  if (!r || typeof r !== 'object') fail('INVALID_INPUT', '보상 정보를 확인해 주세요.');
  const x = r as Reward;
  integer(x.cost, 1, 10000, '가격은 1~10,000 사이의 정수여야 해요.');
  if (x.stock !== null) integer(x.stock, 0, 100000, '재고는 0 이상의 정수 또는 무제한이어야 해요.');
  for (const field of ['active','shop','gacha'] as const) if (typeof x[field] !== 'boolean') fail('INVALID_INPUT', '보상 공개 설정을 확인해 주세요.');
  const duration = hasOwn(x, 'durationMinutes') ? x.durationMinutes : existing && hasOwn(existing, 'durationMinutes') ? existing.durationMinutes : undefined;
  if (hasOwn(x, 'durationMinutes') && duration !== null) integer(duration, 1, 1440, '시간은 1~1,440분의 정수로 입력해 주세요.');
  const durationFields = hasOwn(x, 'durationMinutes') || existing && hasOwn(existing, 'durationMinutes') ? {durationMinutes: duration} : {};
  return {...durationFields,id: text(x.id,'보상 ID',80),title:text(x.title,'보상 이름',60),description:text(x.description,'보상 설명',240,true),
    icon:text(x.icon,'아이콘',12),cost:x.cost,stock:x.stock,active:x.active,shop:x.shop,gacha:x.gacha,version:existing ? existing.version + 1 : 1};
}
function appendLedger(s: State, ctx: Context, kind: Ledger['kind'], delta: number, reason: string, refId: string) {
  const balance = s.balance + delta;
  if (balance < 0) fail('INSUFFICIENT_STARS', '별이 부족해요. 칭찬 별을 조금 더 모아 주세요.');
  if (!Number.isSafeInteger(balance) || balance > 10000000) fail('LIMIT', '별 보유 한도를 초과했어요.');
  s.balance = balance;
  s.ledger.push({id:ctx.newId(),kind,delta,balance,reason,actorId:ctx.actor.id,actorName:ctx.actor.name,createdAt:ctx.now,refId});
}
function acquire(s: State, reward: Reward, source: Coupon['source'], cost: number, ctx: Context, minutes: number | null = rewardDuration(reward)): Coupon {
  if (reward.stock !== null && reward.stock < 1) fail('SOLD_OUT', '보상 재고가 없어요. 다른 선물을 골라 주세요.');
  if (s.balance < cost) fail('INSUFFICIENT_STARS', '별이 부족해요. 칭찬 별을 조금 더 모아 주세요.');
  const coupon: Coupon = {id:ctx.newId(),rewardId:reward.id,title:reward.title,description:reward.description,icon:reward.icon,source,stockConsumed:reward.stock!==null,status:'available',createdAt:ctx.now,durationMinutes:minutes,...(minutes===null?{}:{remainingMinutes:minutes,usageVersion:0,usageHistory:[]})};
  appendLedger(s,ctx,source === 'gift' ? 'gift' : source === 'shop' ? 'purchase' : 'draw',cost===0?0:-cost,source === 'gift' ? `${reward.title} 보호자 직접 지급` : source === 'shop' ? `${reward.title} 교환` : `${s.box.title} 뽑기`,coupon.id);
  if (reward.stock !== null) { reward.stock--; reward.version++; }
  s.inventory.push(coupon);
  return coupon;
}
/** Accepts untrusted JSON; every used property is validated inside the switch. */
export function applyAction(original: State, input: unknown, ctx: Context): Transition {
  if (!input || typeof input !== 'object' || !('type' in input)) fail('INVALID_INPUT','올바른 명령이 아니에요.');
  if (original.schema !== 1) fail('SCHEMA','앱 업데이트가 필요해요.');
  const s = structuredClone(original);
  const action = input as Action;
  let result: Result;
  dayKey(ctx.now);
  switch (action.type) {
    case 'learning-lab/save-settings':
    case 'learning-lab/complete-preview':
    case 'learning-lab/save-child':
    case 'learning-lab/complete-child':
    case 'learning-lab/confirm-child':
    case 'learning-lab/set-level':
    case 'learning-lab/reserve-reading':
    case 'learning-lab/reserve-coach-turn': {
      result=applyLearningLabAction(s,action,ctx,{
        decide:stars=>earnDecision(s,stars,earnFor(s).learningMode,ctx.now),
        amount:(subject,day)=>labRuleStars(s,subject,day),
        pay:(run,title,auto)=>{
          const reason=`${title} 활동을 끝까지 해냈어요`;
          const praise:Praise={id:ctx.newId(),actorId:ctx.actor.id,actorName:auto?AUTO_SENDER:ctx.actor.name,stars:run.stars,
            category:'학습 노력',reason,createdAt:ctx.now,reversed:false,learningRunId:run.id,...(auto?{auto:true}:{})};
          appendLedger(s,ctx,'praise',run.stars,reason,praise.id);
          s.praises.push(praise);s.lifetimeEarned+=run.stars;
          return praise.id;
        }});
      if(action.type==='learning-lab/complete-child'){
        const weekly=claimWeekly(s,ctx);
        if(weekly){result.earn={...(result.earn??{status:'none',stars:0}),weekly};result.message=earnMessage(result.message,{status:'none',stars:0,weekly});}
      }
      break;
    }
    case 'english/placement':
    case 'english/complete-session':
    case 'english/complete-talk':
    case 'english/set-unit':
    case 'english/reset-placement': result=applyEnglishAction(s,action,ctx);break;
    case 'learning/save-draft':
    case 'learning/complete-preview':
    case 'learning/publish':
    case 'learning/unpublish':
    case 'learning/complete':
    case 'learning/praise': {
      result=applyLearningAction(s,action,ctx,(run,lesson,auto=false)=>{
        const reason=`${lesson.title} 활동을 끝까지 해냈어요`;
        const praise:Praise={id:ctx.newId(),actorId:ctx.actor.id,actorName:auto?AUTO_SENDER:ctx.actor.name,stars:run.stars,
          category:'학습 노력',reason,createdAt:ctx.now,reversed:false,learningRunId:run.id,...(auto?{auto:true}:{})};
        appendLedger(s,ctx,'praise',run.stars,reason,praise.id);
        s.praises.push(praise);s.lifetimeEarned+=run.stars;
        return praise.id;
      },stars=>earnDecision(s,stars,earnFor(s).learningMode,ctx.now)==='paid');break;
    }
    case 'rule/save': {
      allow(ctx.actor,['admin']);
      if(!action.rule||typeof action.rule!=='object')fail('INVALID_INPUT','칭찬 행동을 확인해 주세요.');
      const incoming=action.rule;
      const rules=structuredClone(allPraiseRules(s));
      const id=text(incoming.id,'행동 ID',80);
      const index=rules.findIndex(r=>r.id===id);
      if(index>=0&&rules[index]!.deleted)fail('RULE_DELETED','삭제한 행동이에요. 새 행동으로 추가해 주세요.');
      if(index<0&&rules.filter(r=>!r.deleted).length>=30)fail('LIMIT','칭찬 행동은 최대 30개까지 등록해 주세요.');
      if(index>=0&&incoming.version!==rules[index]!.version)fail('QUOTE_CHANGED','행동 설정이 바뀌었어요. 다시 열어 주세요.');
      integer(incoming.stars,1,3,'칭찬 별은 1~3개의 정수로 정해 주세요.');
      integer(incoming.dailyLimit,1,10,'하루 횟수는 1~10회의 정수로 정해 주세요.');
      if(typeof incoming.active!=='boolean'||typeof incoming.featured!=='boolean')fail('INVALID_INPUT','공개 설정을 확인해 주세요.');
      const rule: PraiseRule={id,title:text(incoming.title,'행동 이름',60),description:text(incoming.description,'행동 설명',180,true),icon:text(incoming.icon,'아이콘',12),stars:incoming.stars,dailyLimit:incoming.dailyLimit,active:incoming.active,featured:incoming.featured,version:index<0?1:rules[index]!.version+1};
      if(index<0)rules.push(rule);else rules[index]=rule;
      s.praiseRules=rules;bumpRulesVersion(s);result={message:'별 받는 행동을 저장했어요.'};break;
    }
    case 'rule/delete': {
      allow(ctx.actor,['admin']);
      checkRulesVersion(s,action.listVersion);
      const id=text(action.ruleId,'행동 ID',80),rules=structuredClone(allPraiseRules(s));
      const rule=rules.find(r=>r.id===id&&!r.deleted);
      if(!rule)fail('NOT_FOUND','이미 삭제했거나 없는 행동이에요.');
      if(action.version!==rule.version)fail('QUOTE_CHANGED','행동 설정이 바뀌었어요. 최신 목록을 확인해 주세요.');
      rule.deleted=true;rule.deletedAt=ctx.now;rule.active=false;rule.version++;
      s.praiseRules=rules;bumpRulesVersion(s);
      result={message:'행동을 삭제했어요. 이전 칭찬 편지와 별 기록은 그대로 남아요.'};break;
    }
    case 'rule/reorder': {
      allow(ctx.actor,['admin']);
      checkRulesVersion(s,action.version);
      const rules=allPraiseRules(s),visible=rules.filter(r=>!r.deleted),ids=action.ruleIds;
      if(!Array.isArray(ids)||ids.length!==visible.length||ids.length>30||new Set(ids).size!==ids.length||
        ids.some(id=>typeof id!=='string'||!visible.some(r=>r.id===id)))
        fail('INVALID_INPUT','현재 행동을 중복이나 누락 없이 순서대로 보내 주세요.');
      s.praiseRules=[...ids.map(id=>({...visible.find(r=>r.id===id)!})),...rules.filter(r=>r.deleted)];
      bumpRulesVersion(s);result={message:'행동 순서를 저장했어요. 아이 화면에도 같은 순서로 반영돼요.'};break;
    }
    case 'praise/rule': {
      allow(ctx.actor,['admin','giver']);
      const rule=rulesFor(s).find(r=>r.id===action.ruleId&&r.active);
      if(!rule)fail('NOT_FOUND','현재 사용할 수 없는 칭찬 행동이에요.');
      if(rule.version!==action.version)fail('QUOTE_CHANGED','행동 설정이 바뀌었어요. 다시 확인해 주세요.');
      const praiseDate=validatePraiseDate(action.praiseDate,ctx.now);
      if(ruleGivesOn(s,rule.id,praiseDate)>=rule.dailyLimit)fail('DAILY_LIMIT','이 행동은 선택한 날짜에 정한 만큼 칭찬했어요. 날짜와 기록을 확인해 주세요.');
      const praise:Praise={id:ctx.newId(),actorId:ctx.actor.id,actorName:ctx.actor.name,stars:rule.stars,category:'우리 약속',reason:rule.title,createdAt:ctx.now,praiseDate,reversed:false,ruleId:rule.id};
      appendLedger(s,ctx,'praise',rule.stars,rule.title,praise.id);
      s.praises.push(praise);s.lifetimeEarned+=rule.stars;
      result={message:`칭찬 별 ${rule.stars}개와 편지를 보냈어요!`,praiseId:praise.id};break;
    }
    case 'letters/read': {
      allow(ctx.actor,['child']);
      if(!Array.isArray(action.ids)||action.ids.length<1||action.ids.length>100)fail('INVALID_INPUT','읽은 편지를 1~100개 골라 주세요.');
      const ids=[...new Set(action.ids.map(id=>text(id,'편지 ID',80)))];
      if(ids.some(id=>!s.praises.some(p=>p.id===id)))fail('NOT_FOUND','편지를 찾지 못했어요.');
      s.readPraiseIds=[...new Set([...(s.readPraiseIds??[]),...ids])];
      result={message:'편지를 읽었어요. 다른 기기에도 반영돼요.'};break;
    }
    case 'stars/reverse': {
      allow(ctx.actor,['admin']);
      const reason=text(action.reason,'정정 사유',180);
      const grant=s.ledger.find(l=>l.id===action.id&&l.kind==='grant'&&l.delta>0);
      if(!grant)fail('NOT_FOUND','직접 지급한 별 내역을 선택해 주세요.');
      if(s.ledger.some(l=>l.kind==='reversal'&&l.refId===grant.id))fail('ALREADY_REVERSED','이미 정정한 지급이에요.');
      if(s.balance<grant.delta)fail('INSUFFICIENT_STARS','이미 사용한 별은 정정으로 회수할 수 없어요.');
      appendLedger(s,ctx,'reversal',-grant.delta,`별 지급 오류 정정: ${reason}`,grant.id);
      s.lifetimeEarned-=grant.delta;
      result={message:'별 지급 정정 내역을 남겼어요. 원래 기록은 보존돼요.'};break;
    }
    case 'coupon/revoke': {
      allow(ctx.actor,['admin']);
      const reason=text(action.reason,'회수 사유',180);
      const coupon=s.inventory.find(c=>c.id===action.id);
      if(!coupon||coupon.source!=='gift')fail('NOT_FOUND','직접 지급한 선물만 회수할 수 있어요.');
      const time=couponTime(coupon);
      if(time) {
        captureTime(coupon,time,action.usageVersion);
        if (hasOwn(action,'minutes')) fail('INVALID_INPUT','회수할 때 사용 시간을 변경할 수 없어요.');
        if(time.remainingMinutes!==time.totalMinutes || time.usageHistory.length) fail('INVALID_STATE','한 번도 사용하지 않은 선물만 회수할 수 있어요.');
      }
      if(coupon.status!=='available')fail('INVALID_STATE','아직 사용 요청하지 않은 선물만 회수할 수 있어요.');
      if(time)coupon.remainingMinutes=0;
      coupon.status='revoked';coupon.revokedAt=ctx.now;coupon.revokedBy=ctx.actor.name;coupon.revokeReason=reason;
      const reward=s.rewards.find(r=>r.id===coupon.rewardId);
      if(reward&&reward.stock!==null&&coupon.stockConsumed===true){if(reward.stock>=100000)fail('LIMIT','재고 한도를 확인해 주세요.');reward.stock++;reward.version++;}
      appendLedger(s,ctx,'revoke',0,`선물 지급 취소: ${coupon.title} · ${reason}`,coupon.id);
      result={message:'미사용 선물을 회수하고 취소 기록을 남겼어요.'};break;
    }
    case 'stars/grant': {
      allow(ctx.actor,['admin']);
      integer(action.stars,1,10000,'직접 지급할 별은 1~10,000개의 정수로 입력해 주세요.');
      const reason=text(action.reason,'지급 사유',180);
      appendLedger(s,ctx,'grant',action.stars,`보호자 별 지급: ${reason}`,ctx.newId());
      s.lifetimeEarned+=action.stars;
      result={message:`별 ${action.stars}개를 직접 지급했어요.`};break;
    }
    case 'reward/grant': {
      allow(ctx.actor,['admin']);
      const quantity=action.quantity??1;
      integer(quantity,1,20,'선물 지급 수량은 1~20개의 정수로 입력해 주세요.');
      const reason=text(action.reason,'지급 사유',180);
      const reward=s.rewards.find(r=>r.id===action.rewardId&&r.active);
      if(!reward)fail('NOT_FOUND','공개 중인 보상을 선택해 주세요.');
      if(action.version!==reward.version)fail('QUOTE_CHANGED','보상 설정이나 재고가 바뀌었어요. 최신 내용을 확인해 주세요.');
      const duration=rewardDuration(reward);
      if(hasOwn(action,'minutes')) {
        if(duration===null)fail('INVALID_INPUT','일반 쿠폰에는 시간을 지정할 수 없어요.');
        integer(action.minutes,1,duration,'지급 시간은 보상의 전체 시간 이내인 양의 정수로 입력해 주세요.');
      }
      const minutes=hasOwn(action,'minutes')?action.minutes!:duration;
      if(reward.stock!==null&&reward.stock<quantity)fail('SOLD_OUT','선물 재고가 부족해요.');
      let first:Coupon|undefined;
      for(let i=0;i<quantity;i++){
        const coupon=acquire(s,reward,'gift',0,ctx,minutes);
        coupon.grantedById=ctx.actor.id;coupon.grantedByName=ctx.actor.name;coupon.grantReason=reason;
        s.ledger[s.ledger.length-1]!.reason='보호자 선물: '+reward.title+(minutes===null?'':` · 지급 ${minutes}분`)+' · '+reason;
        first??=coupon;
      }
      result={message:'별 차감 없이 '+quantity+'장의 선물'+(minutes===null?'':` (${minutes}분씩 · 총 ${minutes*quantity}분)`)+'을 지급했어요!',coupon:quantity===1?first:undefined};break;
    }
    case 'praise/give': {
      allow(ctx.actor,['admin','giver']);
      integer(action.stars,1,3,'칭찬 별은 1~3개의 정수로 골라 주세요.');
      const reason = text(action.reason,'칭찬 내용',180);
      const praiseDate=validatePraiseDate(action.praiseDate,ctx.now);
      const praise: Praise = {id:ctx.newId(),actorId:ctx.actor.id,actorName:ctx.actor.name,stars:action.stars,category:text(action.category,'칭찬 종류',20),reason,createdAt:ctx.now,praiseDate,reversed:false};
      appendLedger(s,ctx,'praise',action.stars,reason,praise.id);
      s.praises.push(praise); s.lifetimeEarned += action.stars;
      result = {message:`칭찬 별 ${action.stars}개를 붙여줬어요!`,praiseId:praise.id}; break;
    }
    case 'praise/reverse': {
      allow(ctx.actor,['admin']); const p=s.praises.find(p=>p.id===action.id);
      if (!p) fail('NOT_FOUND','칭찬 기록을 찾지 못했어요.');
      if (p.reversed) fail('ALREADY_REVERSED','이미 정정된 칭찬이에요.');
      if (s.balance < p.stars) fail('INSUFFICIENT_STARS','이미 사용한 별은 정정으로 회수할 수 없어요.');
      const reason=text(action.reason,'정정 사유',180);
      appendLedger(s,ctx,'reversal',-p.stars,`입력 오류 정정: ${reason}`,p.id);
      p.reversed=true; s.lifetimeEarned-=p.stars;
      result={message:'오류 정정 내역을 남겼어요. 원래 기록은 보존돼요.'}; break;
    }
    case 'reward/save': {
      allow(ctx.actor,['admin']);
      if (!action.reward || typeof action.reward !== 'object') fail('INVALID_INPUT','보상 정보를 확인해 주세요.');
      const index=s.rewards.findIndex(r=>r.id===action.reward.id);
      if (index < 0 && s.rewards.length >= 100) fail('LIMIT','보상은 최대 100개까지 등록할 수 있어요.');
      if (index >= 0 && action.reward.version !== s.rewards[index]!.version) fail('QUOTE_CHANGED','보상 설정이나 재고가 바뀌었어요. 최신 내용을 확인해 주세요.');
      const reward=validateReward(action.reward,index<0?undefined:s.rewards[index]);
      if(index<0)s.rewards.push(reward);else s.rewards[index]=reward;
      result={message:'보상 설정을 저장했어요.'}; break;
    }
    case 'gacha/set-enabled': {
      allow(ctx.actor,['admin']);
      if(typeof action.enabled!=='boolean')fail('INVALID_INPUT','뽑기 공개 설정을 확인해 주세요.');
      if(isGachaEnabled(s)!==action.enabled)s.box.version++;
      s.gachaEnabled=action.enabled;
      result={message:action.enabled?'아이 화면에 뽑기를 열었어요.':'아이 화면에서 뽑기를 숨겼어요.'};break;
    }
    case 'earn/save-settings': {
      allow(ctx.actor,['admin']);
      const current=earnFor(s),next=action.settings;
      if(!next||typeof next!=='object')fail('INVALID_INPUT','별 모으기 설정을 확인해 주세요.');
      if(action.version!==current.version)fail('QUOTE_CHANGED','다른 기기에서 별 모으기 설정을 바꿨어요. 최신 설정을 확인해 주세요.');
      if(current.version>=Number.MAX_SAFE_INTEGER)fail('LIMIT','설정 버전 한도에 도달했어요.');
      if(typeof next.gameMenu!=='boolean')fail('INVALID_INPUT','게임 메뉴 공개 설정을 확인해 주세요.');
      integer(next.chapterStars,0,5,'챕터 별은 0~5개의 정수로 정해 주세요.');
      integer(next.dailyCap,1,20,'하루 자동 지급 한도는 1~20개의 정수로 정해 주세요.');
      for(const mode of [next.gameMode,next.learningMode])if(mode!=='instant'&&mode!=='confirm')fail('INVALID_INPUT','별 지급 방식을 확인해 주세요.');
      s.earn={gameMenu:next.gameMenu,chapterStars:next.chapterStars,gameMode:next.gameMode,learningMode:next.learningMode,dailyCap:next.dailyCap,version:current.version+1,...(current.rules?{rules:current.rules}:{})};
      result={message:'별 모으기 설정을 저장했어요. 지금부터 새로 하는 활동에 적용돼요.'};break;
    }
    case 'game/chapter-clear': {
      allow(ctx.actor,['child']);
      const order=chapterOrder(action.chapterId),awards=s.gameAwards??[];
      // A chapter is judged exactly once, with the settings of that moment; resends and other devices change nothing.
      const known=awards.find(a=>a.chapterId===action.chapterId);
      if(known){result={message:'이미 기록한 모험이에요.',earn:{status:known.status==='dismissed'?'none':known.status,stars:known.stars}};break;}
      const settings=earnFor(s),stars=settings.chapterStars;
      const award:GameAward={id:ctx.newId(),chapterId:action.chapterId,stars,status:'none',day:dayKey(ctx.now),createdAt:ctx.now};
      const decision=earnDecision(s,stars,settings.gameMode,ctx.now);
      if(decision==='paid')payGame(s,ctx,award,true);else award.status=decision;
      s.gameAwards=[...awards,award];
      result={message:decision==='paid'?`${order}장을 끝내고 별 ${stars}개를 받았어요!`:decision==='pending'?`${order}장을 끝냈어요. 별 ${stars}개는 보호자가 확인해 줄 거예요.`:`${order}장을 끝냈어요.`,
        earn:{status:decision,stars},...(award.praiseId?{praiseId:award.praiseId}:{})};break;
    }
    case 'earn/save-rules': {
      allow(ctx.actor,['admin']);
      const current=earnFor(s),next=action.rules;
      if(!next||typeof next!=='object'||Array.isArray(next))fail('INVALID_INPUT','별 규칙을 확인해 주세요.');
      if(action.version!==current.version)fail('QUOTE_CHANGED','다른 기기에서 별 모으기 설정을 바꿨어요. 최신 설정을 확인해 주세요.');
      if(current.version>=Number.MAX_SAFE_INTEGER)fail('LIMIT','설정 버전 한도에 도달했어요.');
      const rules:Partial<Record<EarnRuleId,EarnRuleSetting>>={...(current.rules??{})};
      for(const [id,value] of Object.entries(next)){
        const rule=earnRule(id);
        if(!rule||!value||typeof value!=='object'||typeof value.on!=='boolean')fail('INVALID_INPUT','별 규칙을 확인해 주세요.');
        integer(value.stars,1,rule.maxStars,`「${rule.title}」의 별은 1~${rule.maxStars}개의 정수로 정해 주세요.`);
        rules[rule.id]={on:value.on,stars:value.stars};
      }
      s.earn={...current,rules,version:current.version+1};
      result={message:'별 규칙을 저장했어요. 지금부터 새로 끝내는 활동에 적용돼요.'};break;
    }
    case 'game/quest-clear': {
      allow(ctx.actor,['child']);
      const title=islandQuest(action.questId),awards=s.gameAwards??[];
      // Like a chapter: judged exactly once with the settings of that moment; resends and other devices change nothing.
      const known=awards.find(a=>a.chapterId===action.questId);
      if(known){result={message:'이미 기록한 퀘스트예요.',earn:{status:known.status==='dismissed'?'none':known.status,stars:known.stars}};break;}
      const settings=earnFor(s),stars=settings.chapterStars,day=dayKey(ctx.now);
      const award:GameAward={id:ctx.newId(),chapterId:action.questId,stars,status:'none',day,createdAt:ctx.now};
      const paidToday=awards.filter(a=>a.chapterId.startsWith('island-')&&a.day===day&&a.status==='paid').length;
      let decision=earnDecision(s,stars,settings.gameMode,ctx.now);
      if(decision==='paid'&&paidToday>=ISLAND_QUESTS_PER_DAY)decision='pending';
      if(decision==='paid')payGame(s,ctx,award,true);else award.status=decision;
      s.gameAwards=[...awards,award];
      result={message:decision==='paid'?`「${title}」을(를) 해내고 별 ${stars}개를 받았어요!`:decision==='pending'?`「${title}」을(를) 해냈어요. 별 ${stars}개는 보호자가 확인해 줄 거예요.`:`「${title}」을(를) 해냈어요.`,
        earn:{status:decision,stars},...(award.praiseId?{praiseId:award.praiseId}:{})};break;
    }
    case 'earn/claim': {
      allow(ctx.actor,['child']);
      const rule=earnRule(action.ruleId);
      if(!rule||rule.server)fail('INVALID_INPUT','별 규칙을 확인해 주세요.');
      const key=text(action.key,'활동 번호',80),label=action.label===undefined?'':text(action.label,'활동 이름',40,true);
      const outcome=claimEarn(s,ctx,rule,key,label);
      const weekly=rule.study?claimWeekly(s,ctx):undefined;
      const earn:EarnOutcome={...outcome,...(weekly?{weekly}:{})};
      const praiseId=(s.earnClaims??[]).find(c=>c.ruleId===rule.id&&c.key===key&&c.praiseId)?.praiseId;
      result={message:earnMessage('끝까지 해냈어요!',earn),earn,...(praiseId?{praiseId}:{})};break;
    }
    case 'earn/confirm': case 'earn/dismiss': {
      allow(ctx.actor,['admin']);
      const award=(s.gameAwards??[]).find(a=>a.id===action.awardId);
      const claim=award?undefined:(s.earnClaims??[]).find(c=>c.id===action.awardId);
      if(claim){
        if(claim.status!=='pending')fail('INVALID_STATE','이미 처리한 기록이에요. 최신 목록을 확인해 주세요.');
        if(action.type==='earn/dismiss'){claim.status='dismissed';result={message:'이 기록은 별 없이 닫았어요.'};break;}
        const note=action.note===undefined?'':text(action.note,'칭찬 말',100,true);
        result={message:`확인하고 칭찬 별 ${claim.stars}개를 보냈어요!`,praiseId:payClaim(s,ctx,claim,false,note)};break;
      }
      if(!award)fail('NOT_FOUND','확인할 별 기록을 찾지 못했어요.');
      if(award.status!=='pending')fail('INVALID_STATE','이미 처리한 기록이에요. 최신 목록을 확인해 주세요.');
      if(action.type==='earn/dismiss'){award.status='dismissed';result={message:'이 기록은 별 없이 닫았어요.'};break;}
      result={message:`확인하고 칭찬 별 ${award.stars}개를 보냈어요!`,praiseId:payGame(s,ctx,award,false)};break;
    }
    case 'box/save': {
      allow(ctx.actor,['admin']); const b=action.box;
      if (!b || typeof b !== 'object') fail('INVALID_INPUT','상자 설정을 확인해 주세요.');
      integer(b.cost,1,10000,'뽑기 비용은 1~10,000개의 정수여야 해요.');
      integer(b.dailyLimit,1,10,'하루 뽑기 횟수는 1~10회로 설정해 주세요.');
      if (!Array.isArray(b.items) || b.items.length<1 || b.items.length>20) fail('INVALID_INPUT','보상은 1~20개 선택해 주세요.');
      const seen=new Set<string>();
      const items=b.items.map(i=>{
        if(!i || typeof i!=='object')fail('INVALID_INPUT','확률 항목을 확인해 주세요.');
        const id=text(i.rewardId,'보상 ID',80);
        if(seen.has(id)) fail('INVALID_INPUT','중복 보상이 있어요.'); seen.add(id);
        integer(i.weight,1,100,'확률은 1~100의 정수로 입력해 주세요.');
        const r=s.rewards.find(r=>r.id===id);
        if(!r || !r.gacha)fail('INVALID_INPUT','뽑기에 사용할 수 있는 보상을 골라 주세요.');
        return {rewardId:id,weight:i.weight};
      });
      if(items.reduce((n,i)=>n+i.weight,0)!==100) fail('INVALID_INPUT','확률 합계가 100%가 되어야 해요.');
      s.box={title:text(b.title,'상자 이름',60),cost:b.cost,dailyLimit:b.dailyLimit,items,version:s.box.version+1};
      result={message:'뽑기 설정을 저장했어요.'}; break;
    }
    case 'spend/shop': {
      allow(ctx.actor,['child']);
      const r=s.rewards.find(r=>r.id===action.rewardId);
      if(!r || !r.active || !r.shop)fail('NOT_FOUND','지금 교환할 수 없는 보상이에요.');
      if(action.version!==r.version)fail('QUOTE_CHANGED','보상 설정이 바뀌었어요. 다시 확인해 주세요.');
      const coupon=acquire(s,r,'shop',r.cost,ctx);
      result={message:`${r.title}을(를) 보관함에 넣었어요!`,coupon}; break;
    }
    case 'spend/draw': {
      allow(ctx.actor,['child']);
      if(!isGachaEnabled(s))fail('GACHA_DISABLED','지금은 뽑기가 닫혀 있어요. 보호자가 열면 이용할 수 있어요.');
      const pool=poolFor(s);
      if(!pool.length)fail('EMPTY_POOL','지금 뽑을 수 있는 보상이 없어요. 보호자에게 알려 주세요.');
      if(action.quote!==drawQuote(s))fail('QUOTE_CHANGED','보상 목록이나 확률이 바뀌었어요. 확인 후 다시 뽑아 주세요.');
      if(drawsToday(s,ctx.now)>=s.box.dailyLimit)fail('DAILY_LIMIT','오늘 뽑기는 모두 했어요. 남은 별은 모아 두어요!');
      const random=ctx.random();
      if(!Number.isFinite(random)||random<0||random>=1)fail('RANDOM','추첨을 완료하지 못했어요. 별은 차감하지 않았어요.');
      const total=pool.reduce((n,i)=>n+i.weight,0);
      let remaining=random*total; let selected=pool[pool.length-1]!;
      for(const item of pool){if(remaining<item.weight){selected=item;break;}remaining-=item.weight;}
      const coupon=acquire(s,selected.reward,'draw',s.box.cost,ctx);
      s.draws.push({id:ctx.newId(),cost:s.box.cost,couponId:coupon.id,rewardId:selected.reward.id,boxTitle:s.box.title,day:dayKey(ctx.now),createdAt:ctx.now,
        odds:pool.map(i=>({rewardId:i.reward.id,title:i.reward.title,probability:i.probability}))});
      result={message:'선물이 도착했어요!',coupon}; break;
    }
    // A guardian records a use the child never requested on screen. Its own action, so a late coupon/use can never land on an available coupon.
    case 'coupon/use-direct': {
      allow(ctx.actor,['admin']);
      const c=s.inventory.find(c=>c.id===action.id);
      if(!c)fail('NOT_FOUND','보상 쿠폰을 찾지 못했어요.');
      const time=couponTime(c);
      if(time)captureTime(c,time,action.usageVersion);
      if(c.status!=='available')fail('INVALID_STATE','쿠폰 상태가 바뀌었어요. 새로 확인해 주세요.');
      if(time) {
        integer(action.minutes,1,time.remainingMinutes,'사용 시간은 남은 시간 이내인 양의 정수로 입력해 주세요.');
        c.remainingMinutes=time.remainingMinutes-action.minutes;
        c.usageHistory!.push({id:ctx.newId(),minutes:action.minutes,usedAt:ctx.now,actorId:ctx.actor.id,actorName:ctx.actor.name});
        c.status=c.remainingMinutes===0?'used':'available';c.usedAt=c.remainingMinutes===0?ctx.now:undefined;
        result={message:`${action.minutes}분 사용을 완료했어요! 남은 시간은 ${c.remainingMinutes}분이에요.`};
      } else {
        if(hasOwn(action,'minutes'))fail('INVALID_INPUT','시간을 나눠 쓰는 쿠폰이 아니에요.');
        c.status='used';c.usedAt=ctx.now;result={message:'쿠폰을 사용 완료로 처리했어요!'};
      }
      c.note=undefined;
      break;
    }
    case 'coupon/request': case 'coupon/cancel': case 'coupon/approve': case 'coupon/reject': case 'coupon/use': {
      const adminAction=['coupon/approve','coupon/reject','coupon/use'].includes(action.type);
      allow(ctx.actor,adminAction?['admin']:['child']);
      const c=s.inventory.find(c=>c.id===action.id);
      if(!c)fail('NOT_FOUND','보상 쿠폰을 찾지 못했어요.');
      const time=couponTime(c);
      if(time) {
        captureTime(c,time,action.usageVersion);
        if(action.type!=='coupon/request' && hasOwn(action,'minutes'))fail('INVALID_INPUT','요청한 사용 시간은 변경할 수 없어요. 새로 요청해 주세요.');
      }
      const expected: Record<string,CouponStatus>={'coupon/request':'available','coupon/cancel':'requested','coupon/approve':'requested','coupon/reject':'requested','coupon/use':'approved'};
      if(c.status!==expected[action.type])fail('INVALID_STATE','쿠폰 상태가 바뀌었어요. 새로 확인해 주세요.');
      if(time) {
        if(action.type==='coupon/request') {
          integer(action.minutes,1,time.remainingMinutes,'사용 시간은 남은 시간 이내인 양의 정수로 입력해 주세요.');
          c.status='requested';c.requestedMinutes=action.minutes;c.requestedAt=ctx.now;c.approvedAt=undefined;c.note=undefined;
          result={message:`${action.minutes}분 사용을 보호자에게 요청했어요.`};
        } else if(action.type==='coupon/cancel' || action.type==='coupon/reject') {
          c.status='available';c.requestedMinutes=undefined;c.requestedAt=undefined;c.approvedAt=undefined;
          if(action.type==='coupon/reject')c.note=text(action.note??'지금은 어렵지만 다음에 사용해요.','안내',180);
          result={message:action.type==='coupon/cancel'?'사용 요청을 취소했어요.':'쿠폰을 보관함으로 돌려보냈어요. 다시 요청할 수 있어요.'};
        } else {
          if(time.requestedMinutes===null || time.requestedMinutes<1)fail('INVALID_STATE','요청한 시간을 확인할 수 없어요. 새로고침해 주세요.');
          if(action.type==='coupon/approve') {
            c.status='approved';c.approvedAt=ctx.now;
            result={message:`${time.requestedMinutes}분 사용을 승인했어요. 선물을 준 뒤 사용 완료를 눌러 주세요.`};
          } else {
            c.remainingMinutes=time.remainingMinutes-time.requestedMinutes;
            c.usageHistory!.push({id:ctx.newId(),minutes:time.requestedMinutes,usedAt:ctx.now,actorId:ctx.actor.id,actorName:ctx.actor.name});
            c.requestedMinutes=undefined;c.requestedAt=undefined;c.approvedAt=undefined;
            c.status=c.remainingMinutes===0?'used':'available';c.usedAt=c.remainingMinutes===0?ctx.now:undefined;
            result={message:`${time.requestedMinutes}분 사용을 완료했어요! 남은 시간은 ${c.remainingMinutes}분이에요.`};
          }
        }
        break;
      }
      if(action.type==='coupon/request'){c.status='requested';c.requestedAt=ctx.now;c.note=undefined;result={message:'보호자에게 사용을 요청했어요.'};}
      else if(action.type==='coupon/cancel'){c.status='available';c.requestedAt=undefined;result={message:'사용 요청을 취소했어요.'};}
      else if(action.type==='coupon/approve'){c.status='approved';c.approvedAt=ctx.now;result={message:'사용을 승인했어요. 선물을 준 뒤 사용 완료를 눌러 주세요.'};}
      else if(action.type==='coupon/reject'){c.status='available';c.note=text(action.note??'지금은 어렵지만 다음에 사용해요.','안내',180);c.requestedAt=undefined;result={message:'쿠폰을 보관함으로 돌려보냈어요. 다시 요청할 수 있어요.'};}
      else {c.status='used';c.usedAt=ctx.now;result={message:'선물 전달을 완료했어요!'};}
      break;
    }
    case 'goal/set': {
      allow(ctx.actor,['child']);
      const r=s.rewards.find(r=>r.id===action.rewardId && r.active && r.shop);
      if(!r)fail('NOT_FOUND','목표로 정할 보상을 찾지 못했어요.');
      s.goalRewardId=r.id; result={message:'모으고 싶은 선물을 골랐어요!'};break;
    }
    case 'profile/save': {
      allow(ctx.actor,['admin']);s.familyName=text(action.familyName,'가족 이름',40);s.childName=text(action.childName,'아이 별명',20);
      result={message:'가족 이름을 저장했어요.'};break;
    }
    default: fail('UNKNOWN_ACTION','알 수 없는 명령이에요.');
  }
  if (s.balance !== s.ledger.reduce((n,l)=>n+l.delta,0)) fail('INVARIANT','별 기록이 일치하지 않아요. 보호자에게 알려 주세요.');
  return {state:s,result};
}
export function emptyState(familyName='우리 가족',childName='연준이'): State {
  return {schema:1,familyName,childName,balance:0,lifetimeEarned:0,goalRewardId:null,gachaEnabled:false,rewards:[],
    box:{title:'반짝 선물 상자',cost:5,dailyLimit:3,version:1,items:[]},praises:[],ledger:[],inventory:[],draws:[]};
}
export function exampleRewards(): Reward[] {
  return [
    ['r-play','놀이 선택권','오늘 함께할 놀이를 골라요.','🎲',5,null],
    ['r-book','잠자리 책 한 권 더','좋아하는 책을 함께 읽어요.','📚',10,null],
    ['r-soccer','아빠와 축구 놀이','날씨 좋은 날, 함께 공을 차요.','⚽',15,null],
    ['r-meal','저녁 메뉴 선택권','가족이 함께 먹을 메뉴를 골라요.','🍝',20,null],
    ['r-movie','가족 영화 선택권','가족 영화의 주인공은 나!','🎬',30,null],
    ['r-trip','특별한 체험 나들이','가족과 상의해서 체험을 정해요.','🎡',50,1],
  ].map(([id,title,description,icon,cost,stock])=>({id:id as string,title:title as string,description:description as string,icon:icon as string,cost:cost as number,stock:stock as number|null,active:true,shop:true,gacha:true,version:1}));
}
export function demoState(now=new Date().toISOString()): State {
  let s=emptyState();s.rewards=exampleRewards();s.goalRewardId='r-movie';
  s.box.items=[{rewardId:'r-play',weight:60},{rewardId:'r-book',weight:25},{rewardId:'r-soccer',weight:10},{rewardId:'r-movie',weight:5}];
  const reasons=[['스스로','스스로 양치하고 정리했어요','엄마'],['도전','어려운 문제도 다시 도전했어요','아빠'],['배려','친구의 이야기를 끝까지 들었어요','엄마'],['노력','축구 연습에 즐겁게 참여했어요','아빠'],['스스로','놀고 난 장난감을 정리했어요','엄마'],['배려','가족에게 따뜻하게 인사했어요','할머니'],['도전','처음 하는 일에 용기를 냈어요','아빠'],['노력','포기하지 않고 끝까지 해 봤어요','엄마'],['배려','가족을 도와주었어요','아빠'],['스스로','외출 준비를 스스로 했어요','엄마']];
  reasons.forEach((r,i)=>{const when=new Date(new Date(now).getTime()-(reasons.length-1-i)*5*3600000).toISOString();
    s=applyAction(s,{type:'praise/give',stars:i===0?1:3,category:r[0],reason:r[1]}, {actor:{id:r[2]==='아빠'?'dad':r[2]==='엄마'?'mom':'grandma',name:r[2]!,role:'admin'},now:when,newId:()=>crypto.randomUUID(),random:()=>0}).state;
  });
  s=applyAction(s,{type:'spend/shop',rewardId:'r-play',version:1},{actor:{id:'child',name:'연준이',role:'child'},now,newId:()=>crypto.randomUUID(),random:()=>0}).state;
  return s; // 28 earned - 5 exchanged = 23 stars.
}

/** Legacy families use these editable defaults without any balance/data migration. */
export function defaultPraiseRules():PraiseRule[]{return [
  ['tidy','🧸','장난감 정리하기','놀고 난 장난감을 제자리에 넣어요.'],
  ['ready','🪥','스스로 준비하기','양치하거나 준비물을 챙겨요.'],
  ['try','📚','끝까지 도전하기','어려워도 한 번 더 해 봐요.'],
  ['kind','💗','따뜻하게 말하기','가족과 친구에게 친절하게 말해요.'],
  ['share','🤝','함께 배려하기','차례를 기다리거나 함께 나눠요.'],
  ['practice','⚽','즐겁게 연습하기','운동이나 새로운 활동에 도전해요.']
].map(([id,icon,title,description],i)=>({id:'rule-'+id,icon:icon!,title:title!,description:description!,stars:1,dailyLimit:1,active:true,featured:i<3,version:1}));}
function allPraiseRules(s:State):PraiseRule[]{return s.praiseRules??defaultPraiseRules();}
export function rulesFor(s:State):PraiseRule[]{return allPraiseRules(s).filter(r=>!r.deleted);}
export function rulesVersion(s:State):number{return s.praiseRulesVersion??0;}
function checkRulesVersion(s:State,value:unknown):void {
  integer(value,0,Number.MAX_SAFE_INTEGER,'행동 목록 버전을 확인해 주세요.');
  if(value!==rulesVersion(s))fail('QUOTE_CHANGED','다른 기기에서 행동 목록을 바꿨어요. 최신 목록을 확인해 주세요.');
}
function bumpRulesVersion(s:State):void {
  const version=rulesVersion(s);
  if(!Number.isSafeInteger(version)||version>=Number.MAX_SAFE_INTEGER)fail('LIMIT','행동 목록 버전 한도에 도달했어요.');
  s.praiseRulesVersion=version+1;
}
/** Date of the praised behavior, deliberately independent of immutable issuance time. */
export function praiseDateFor(p:Praise):string{return p.praiseDate??dayKey(p.createdAt);}
export function validatePraiseDate(value:unknown,now:string):string {
  if(value===undefined)return dayKey(now);
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.startsWith('0000'))
    fail('INVALID_INPUT','칭찬일자를 올바른 날짜로 선택해 주세요.');
  const parsed=new Date(`${value}T00:00:00.000Z`);
  if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==value||value>dayKey(now))
    fail('INVALID_INPUT','칭찬일자는 오늘까지의 실제 날짜로 선택해 주세요.');
  return value;
}
export function ruleGivesOn(s:State,id:string,date:string):number{return s.praises.filter(p=>!p.reversed&&p.ruleId===id&&praiseDateFor(p)===date).length;}
export function ruleGivesToday(s:State,id:string,now:string):number{return ruleGivesOn(s,id,dayKey(now));}
export function unreadPraises(s:State):Praise[]{const read=new Set(s.readPraiseIds??[]);return s.praises.filter(p=>!p.reversed&&!read.has(p.id));}

export function archivedPraises(s:State):Praise[]{const read=new Set(s.readPraiseIds??[]);return s.praises.filter(p=>!p.reversed&&read.has(p.id));}
