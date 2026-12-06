/** Sub-categories for the guardian's two long pages (learning test, settings): the left menu lists the parts and the
 * right side shows one part at a time. Works on the rendered page, so the pages keep producing all their sections. */
interface Group {id:string;label:string;nodes:HTMLElement[]}
const chosen:Record<string,string>={};
const text=(el:Element)=>(el.querySelector('h2')?.textContent??'').trim();
const LEARNING_REST:[RegExp,string,string][]=[[/에게 열기|의 단계/, 'open','아이에게 열기'],[/영어 진도/,'영어','영어'],[/다음 활동 설정/,'levels','난이도 설정']];
function learningGroups(page:HTMLElement):Group[]{
 const groups:Group[]=[],add=(id:string,label:string,node:HTMLElement)=>{let g=groups.find(x=>x.id===id);if(!g){g={id,label,nodes:[]};groups.push(g);}g.nodes.push(node);};
 const rest:[string,string,HTMLElement][]=[];
 for(const node of [...page.children] as HTMLElement[]){
  if(node.matches('.lab-heading,.lab-intro'))continue;
  // Each subject section is its own part, named by the words before " · " in its heading.
  if(node.matches('.lab-section')){const name=text(node).split(' · ')[0]!.trim()||'활동';add(name,name,node);continue;}
  const rule=LEARNING_REST.find(([pattern])=>pattern.test(text(node)));
  rest.push(rule?[rule[1],rule[2],node]:['records','기록',node]);
 }
 for(const [id,label,node] of rest)add(id,label,node);
 return groups;
}
const FAMILY:[RegExp,string,string][]=[[/뽑기|별 모으기/,'stars','별·게임 설정'],[/별 규칙/,'rules','별 규칙'],[/프로필|보호자와 가족|가족 이름/,'family','가족·기기'],[/기록과 연결/,'records','기록·연결'],[/^$/,'links','테스트·바로가기']];
function familyGroups(main:HTMLElement):Group[]{
 const groups:Group[]=[];
 for(const node of [...main.children] as HTMLElement[]){
  const rule=node.matches('.settings-shortcuts')?FAMILY[4]!:(node.matches('.page-heading')?undefined:FAMILY.find(([pattern])=>pattern.test(text(node))))??FAMILY[2]!;
  let g=groups.find(x=>x.id===rule[1]);if(!g){g={id:rule[1],label:rule[2],nodes:[]};groups.push(g);}g.nodes.push(node);
 }
 return FAMILY.flatMap(([, id])=>groups.filter(g=>g.id===id));
}
const buttons=(page:string,groups:Group[],active:string,cls:string)=>`<div class="${cls}" role="group" aria-label="하위 메뉴">${groups.map(g=>`<button type="button" data-sub="${g.id}" data-sub-page="${page}" class="${g.id===active?'active':''}" ${g.id===active?'aria-current="true"':''}>${g.label}</button>`).join('')}</div>`;
/** Call after every render. Does nothing on pages without parts. */
export function applySubnav(root:HTMLElement):void{
 // Browser scenarios that walk a whole page set this flag before the app starts.
 if((window as {PRAISE_SHOW_ALL_PARTS?:boolean}).PRAISE_SHOW_ALL_PARTS)return;
 root.querySelectorAll('.subnav,.subnav-chips').forEach(el=>el.remove());
 const lab=root.querySelector<HTMLElement>('.role-admin .lab-page'),home=lab?.querySelector(':scope > .lab-heading')?lab:null;
 const main=root.querySelector<HTMLElement>('.role-admin #main-content'),settings=main?.querySelector(':scope > .settings-shortcuts')?main:null;
 const page=home?'learning':settings?'family':'';if(!page)return;
 const groups=home?learningGroups(home):familyGroups(settings!);if(groups.length<2)return;
 const active=groups.some(g=>g.id===chosen[page])?chosen[page]!:groups[0]!.id;
 for(const g of groups)for(const node of g.nodes)node.hidden=g.id!==active;
 root.querySelector(`.sidebar [data-nav="${page}"]`)?.insertAdjacentHTML('afterend',buttons(page,groups,active,'subnav'));
 const anchor=home?home.querySelector(':scope > .lab-intro')??home.querySelector(':scope > .lab-heading'):null;
 if(anchor)anchor.insertAdjacentHTML('afterend',buttons(page,groups,active,'subnav-chips'));else settings!.insertAdjacentHTML('afterbegin',buttons(page,groups,active,'subnav-chips'));
}
if(typeof document!=='undefined')document.addEventListener('click',event=>{
 const source=(event.target as Element|null)?.closest<HTMLElement>('[data-sub]'),root=document.querySelector<HTMLElement>('#app');if(!source||!root)return;
 chosen[source.dataset.subPage??'']=source.dataset.sub??'';applySubnav(root);
 if(source.closest('.subnav'))window.scrollTo({top:0,behavior:'instant'});
});
