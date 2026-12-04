// Finish-screen wording for stars from `earn/claim` (plan 05). Screens show these lines right when the child finishes.
import type {EarnOutcome} from '../supabase/functions/_shared/domain.ts';
/** One short line per thing that happened; empty when no star is involved (the rule is off or today's count is used up). */
export function earnNoticeLines(earn:EarnOutcome|undefined|null):string[] {
  if(!earn)return [];
  const lines:string[]=[];
  if(earn.status==='paid')lines.push(`⭐ 별 ${earn.stars}개를 받았어요!`);
  else if(earn.status==='pending')lines.push(`⭐ 별 ${earn.stars}개는 보호자가 확인해 줄 거예요`);
  if(earn.later)lines.push(`💌 별 ${earn.later}개는 엄마 아빠의 칭찬과 함께 와요`);
  if(earn.weekly)lines.push(earn.weekly.status==='paid'?`📅 이번 주 3일을 채워서 별 ${earn.weekly.stars}개를 더 받았어요!`:`📅 이번 주 3일을 채웠어요. 별 ${earn.weekly.stars}개는 보호자가 확인해 줄 거예요`);
  return lines;
}
