import React, {useEffect, useMemo, useState} from 'react';

type CuisineKey = 'Steakhouse' | 'Italian' | 'Sushi/Japanese' | 'Mexican' | 'Chinese' | 'Indian' | 'American' | 'Mediterranean' | 'French' ;
type GoalPreset = 'Cut (rapid)' | 'Cut (steady)' | 'Maintenance while traveling';
type AlcoholType = 'wine' | 'spirits' | 'beer' | 'none';
type Mode = 'Quick' | 'Standard' | 'Power';

const UI = {
  Button: (props: any) => <button {...props} className={
    `inline-flex items-center justify-center rounded-2xl px-4 py-2 text-sm font-medium shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2
     disabled:opacity-50 disabled:cursor-not-allowed
     bg-gray-900 text-white hover:bg-gray-800 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-200 ` + (props.className??'')} />,
  Input: (props: any) => <input {...props} className={
    `w-full rounded-xl border px-3 py-2 text-sm bg-white dark:bg-gray-900 border-gray-300 dark:border-gray-700
     focus:outline-none focus:ring-2 focus:ring-blue-500 ` + (props.className??'')} />,
  Textarea: (props: any) => <textarea {...props} className={
    `w-full rounded-xl border px-3 py-2 text-sm bg-white dark:bg-gray-900 border-gray-300 dark:border-gray-700
     focus:outline-none focus:ring-2 focus:ring-blue-500 ` + (props.className??'')} />,
  Switch: ({checked, onCheckedChange}: any) => (
    <button aria-pressed={checked} onClick={()=>onCheckedChange?.(!checked)}
      className={`h-6 w-11 rounded-full transition-colors ${checked?'bg-blue-600':'bg-gray-300'} relative`}>
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${checked?'translate-x-5':'translate-x-0.5'}`} />
    </button>
  ),
  Badge: (props: any) => <span {...props} className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100 ${props.className??''}`} />,
  Card: (props: any) => <div {...props} className={`rounded-2xl border shadow-sm bg-white/90 dark:bg-gray-900/90 backdrop-blur border-gray-200 dark:border-gray-800 ${props.className??''}`} />,
  CardHeader: (props: any) => <div {...props} className={`p-4 ${props.className??''}`} />,
  CardTitle: (props: any) => <h3 {...props} className={`text-lg font-semibold ${props.className??''}`} />,
  CardDescription: (props: any) => <p {...props} className={`text-sm text-gray-600 dark:text-gray-300 ${props.className??''}`} />,
  CardContent: (props: any) => <div {...props} className={`p-4 pt-0 ${props.className??''}`} />,
  CardFooter: (props: any) => <div {...props} className={`p-4 pt-0 flex gap-2 ${props.className??''}`} />,
};

type Dish = {
  name: string;
  notes?: string;
  price?: number;
  tags?: string[];
  proteinType?: string;
  cooking?: string[];
  sauces?: string[];
  sides?: string[];
  isHighSodium?: boolean;
  allergens?: string[];
}

type MacroRange = { kcal: [number, number], protein: [number, number], carbs: [number, number], fat: [number, number], fiber: [number, number] };

type RankedPick = {
  rank: number;
  dish: Dish;
  why: string;
  script: string;
  macros: MacroRange;
  proteinPer100kcal: number;
  sodiumFlag?: boolean;
  priceEstimate?: number;
  badges: string[];
  backups: { outOfStock: string; cantModify: string }[];
};

type CuisineTemplate = {
  defaultPicks: Dish[];
  scripts?: string[];
  cautions?: string[];
  bestSides?: string[];
  dessertMatrix?: { green: string[], amber: string[], red: string[] };
  sodiumSwaps?: Record<string,string>;
}

type State = {
  mode: Mode;
  goal: GoalPreset;
  bodyWeight?: number;
  dailyKcal?: number;
  proteinTarget?: number;
  remainingKcal?: number;
  remainingProtein?: number;
  mealType: 'lunch'|'dinner';
  trainingDay: boolean;
  cuisine: CuisineKey;
  restaurantUrl?: string;
  menuText?: string;
  dietary: {
    avoidPork?: boolean;
    avoidShellfish?: boolean;
    vegetarian?: boolean;
    pescatarian?: boolean;
    dairyFree?: boolean;
    glutenFree?: boolean;
    nutAllergy?: boolean;
  };
  prefs: {
    lowSodium?: boolean;
    lowCarb?: boolean;
    highFiber?: boolean;
    spice?: 'low'|'medium'|'high';
  };
  alcohol: { plan: 0|1|2, type: AlcoholType };
  budgetMode: boolean;
  socialContext: 'client dinner'|'celebration'|'solo travel';
  nextMorningRebalance: boolean;
  walkMins: 0|10|20;
  favorites: { title: string, summary: string, date: string }[];
  recents: { name: string, cuisine: string, date: string }[];
};

const STORAGE_KEY = 'fdc_v1_state';

const utils:any = {
  HEURISTICS: {
    baseProtein: {
      steak_8oz_grilled: { kcal: 520, protein: 56, fat: 34, carbs: 0, fiber: 0 },
      salmon_6oz_grilled: { kcal: 360, protein: 35, fat: 22, carbs: 0, fiber: 0 },
      chicken_6oz_grilled: { kcal: 280, protein: 46, fat: 6, carbs: 0, fiber: 0 },
      shrimp_6oz_grilled:  { kcal: 200, protein: 42, fat: 3, carbs: 2, fiber: 0 },
      tofu_6oz_grilled:    { kcal: 260, protein: 26, fat: 16, carbs: 8, fiber: 2 },
      sashimi_8pc_mix:     { kcal: 260, protein: 40, fat: 6, carbs: 6, fiber: 0 },
    },
    cookingAdj: {
      fried:   { kcal: [200, 350], fat: [12, 22], sodium: true },
      creamy:  { kcal: [150, 300], fat: [10, 20], sodium: true },
      buttered:{ kcal: [80, 180],  fat: [8, 16],  sodium: false},
      glazed:  { kcal: [50, 120],  carbs:[10, 25], sodium: true },
      breaded: { kcal: [120, 220], carbs:[15, 30], sodium: true },
      alfredo: { kcal: [250, 400], fat: [16, 28], sodium: true },
      aioli:   { kcal: [120, 240], fat: [10, 20], sodium: true },
      soy_heavy:{kcal:[20,60], sodium: true},
    },
    sideAdj: {
      pasta_cup: { kcal: [160, 220], carbs: [30, 40], fiber:[2,4] },
      rice_cup:  { kcal: [180, 230], carbs: [38, 48], fiber:[1,2] },
      fries:     { kcal: [280, 420], carbs: [35, 55], fat:[12,22] },
      mashed:    { kcal: [200, 320], carbs: [30, 45], fat:[8, 14] },
      veg_cup:   { kcal: [40, 90],   carbs: [6, 12],  fiber:[2,5] },
      salad:     { kcal: [40,100],   carbs:[6,12], fiber:[2,4] },
      edamame_cup:{kcal:[120,190], protein:[11,18], carbs:[10,18], fiber:[4,8]},
      cucumber_salad:{kcal:[40,70], fiber:[1,2], carbs:[7,12]},
    },
    sauceAdj: {
      béarnaise: { kcal: [120, 250], fat: [12, 24], sodium: true },
      cream_sauce: { kcal: [150, 300], fat: [10, 20], sodium: true },
      piccata_light:{ kcal:[40,90], carbs:[4,8], sodium:true},
      soy: { kcal: [20, 60], sodium: true},
      teriyaki: { kcal: [60, 120], carbs: [12, 24], sodium: true },
      miso_glaze: { kcal: [50, 100], carbs:[10,20], sodium:true },
      vinaigrette_tbsp: { kcal: [40,80], fat:[4,8]},
    },
  },
  parseMenu(text:string){ return text.split('\n').map(l=>l.trim()).filter(Boolean).map(line=>{
    const d:any={name:line,cooking:[],sauces:[],sides:[],allergens:[]};
    if (/(filet|sirloin|tenderloin|ribeye|steak)/i.test(line)) d.proteinType='beef';
    else if (/(salmon|tuna|cod|branzino|halibut|fish)/i.test(line)) d.proteinType='fish';
    else if (/(chicken|pollo)/i.test(line)) d.proteinType='chicken';
    else if (/(shrimp|prawn|scampi)/i.test(line)) d.proteinType='shrimp';
    else if (/(tofu|tempeh)/i.test(line)) d.proteinType='tofu';
    else if (/(sashimi|nigiri)/i.test(line)) d.proteinType='sashimi';
    if (/grill(ed|)/i.test(line)) d.cooking.push('grilled');
    if (/fried|breaded|katsu|tempura/i.test(line)) d.cooking.push('fried');
    if (/cream|alfredo|béarnaise|beurre|aioli/i.test(line)) d.cooking.push('creamy');
    if (/butter|brown butter/i.test(line)) d.cooking.push('buttered');
    if (/glaze|glazed|teriyaki|miso/i.test(line)) d.cooking.push('glazed');
    if (/soy/i.test(line)) d.cooking.push('soy_heavy');
    if (/béarnaise/i.test(line)) d.sauces.push('béarnaise');
    if (/alfredo|cream/i.test(line)) d.sauces.push('cream_sauce');
    if (/piccata/i.test(line)) d.sauces.push('piccata_light');
    if (/soy/i.test(line)) d.sauces.push('soy');
    if (/teriyaki/i.test(line)) d.sauces.push('teriyaki');
    if (/miso/i.test(line)) d.sauces.push('miso_glaze');
    if (/fries|frites/i.test(line)) d.sides.push('fries');
    if (/mash/i.test(line)) d.sides.push('mashed');
    if (/pasta|spaghetti|rigatoni|penne|linguine/i.test(line)) d.sides.push('pasta_cup');
    if (/rice|risotto/i.test(line)) d.sides.push('rice_cup');
    const lower=line.toLowerCase();
    if (/asparagus|greens|broccoli|veg|salad|spinach|edamame|cucumber/.test(lower)){
      if (/edamame/.test(lower)) d.sides.push('edamame_cup');
      if (/cucumber/.test(lower)) d.sides.push('cucumber_salad');
      if (/spinach|creamed spinach/.test(lower)) d.sides.push('pasta_cup');
      d.sides.push('veg_cup');
      if (/salad/.test(lower)) d.sides.push('salad');
    }
    d.isHighSodium = /(soy|miso|teriyaki|cured|pickled)/i.test(line);
    return d;
  }); }
};

function useLocalState<T>(key:string, initial:T){
  const [val,setVal]=useState<T>(()=>{ try{ const raw=localStorage.getItem(key); return raw? JSON.parse(raw) as T : initial; }catch{return initial;} });
  useEffect(()=>{ localStorage.setItem(key, JSON.stringify(val)); },[key,val]);
  return [val,setVal] as const;
}

const defaultState:any={mode:'Standard',goal:'Cut (steady)',mealType:'dinner',trainingDay:false,cuisine:'Steakhouse',
prefs:{lowSodium:false,lowCarb:false,highFiber:true,spice:'medium'},alcohol:{plan:0,type:'none'},nextMorningRebalance:true,walkMins:10,favorites:[],recents:[]};

const FineDiningCoach: React.FC<{className?:string}> = ({className}) => {
  const [state,setState]=useLocalState('fdc_v1_state', defaultState);

  useEffect(()=>{
    if (!state.bodyWeight) return;
    const dailyKcal = Math.round((state.goal==='Maintenance while traveling'? 14: state.goal==='Cut (rapid)'? 10.5: 11.5) * state.bodyWeight);
    const proteinTarget = Math.round(0.9 * state.bodyWeight);
    setState((s:any)=>({...s, dailyKcal, proteinTarget }));
  },[state.bodyWeight, state.goal]);

  const remainingKcal = state.remainingKcal ?? Math.round(state.dailyKcal ? state.dailyKcal*0.4 : 650);
  const remainingProtein = state.remainingProtein ?? Math.round(state.proteinTarget ? state.proteinTarget*0.4 : 45);

  const dishes = useMemo(()=>{
    if (state.menuText && state.menuText.trim().length>0) return utils.parseMenu(state.menuText);
    return utils.TEMPLATES['Steakhouse'].defaultPicks;
  },[state.menuText, state.cuisine]);

  const ranked = useMemo(()=>{
    const arr = dishes.map((d:any)=>{
      const macros=utils.estimateMacros? utils.estimateMacros(d): {kcal:[500,700],protein:[40,60],carbs:[0,60],fat:[10,35],fiber:[0,8]};
      const pp100 = Math.round(((macros.protein[0]+macros.protein[1])/2 / ((macros.kcal[0]+macros.kcal[1])/2))*1000)/10;
      return {dish:d, macros, script:'grilled if possible; no butter; sauce on the side, light; half starch, double vegetables', score: pp100};
    });
    arr.sort((a:any,b:any)=>b.score-a.score);
    return arr.slice(0,3).map((r:any,i:number)=>({rank:i+1, dish:r.dish, why:'Protein density with calorie control.', script:r.script, macros:r.macros, proteinPer100kcal:r.score, sodiumFlag:r.dish?.isHighSodium, priceEstimate:r.dish?.price, badges:['High-Protein'], backups:[{outOfStock:'Nearest lean protein + same script.', cantModify:'Bun-less burger or grilled skewers, sauce side.'}]}));
  },[dishes]);

  const best = ranked[0];
  const summary = best? `${best.dish.name} — Mods: ${best.script}. Est: ${best.macros.kcal[0]}–${best.macros.kcal[1]} kcal, ${best.macros.protein[0]}–${best.macros.protein[1]} g P.` : '';

  return (
    <div className={`fine-dining-coach w-full max-w-3xl mx-auto p-4 sm:p-6 text-gray-900 dark:text-gray-100 ${className??''}`}>
      <header className="mb-4">
        <h1 className="text-2xl font-bold tracking-tight">Fine Dining Coach</h1>
        <p className="text-sm text-gray-600 dark:text-gray-300">Make elite choices at restaurants in under 60 seconds. All local.</p>
      </header>

      <div className="flex gap-2 mb-4">
        {(['Quick','Standard','Power'] as Mode[]).map(m=>(
          <UI.Button key={m} onClick={()=>setState((s:any)=>({...s, mode:m}))} className={`${state.mode===m?'ring-2 ring-blue-500':''}`}>{m} Mode</UI.Button>
        ))}
      </div>

      <UI.Card className="mb-4">
        <UI.CardHeader>
          <UI.CardTitle>Inputs</UI.CardTitle>
          <UI.CardDescription>Progressive inputs; defaults provided.</UI.CardDescription>
        </UI.CardHeader>
        <UI.CardContent className="grid grid-cols-1 gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs">Cuisine</label>
              <select className="w-full rounded-xl border px-3 py-2 bg-white dark:bg-gray-900" value={state.cuisine}
                onChange={e=>setState((s:any)=>({...s, cuisine: e.target.value as CuisineKey}))}>
                <option>Steakhouse</option><option>Italian</option><option>Sushi/Japanese</option><option>Mexican</option><option>Chinese</option><option>Indian</option><option>American</option><option>Mediterranean</option><option>French</option>
              </select>
            </div>
            <div>
              <label className="text-xs">Remaining Calories (kcal)</label>
              <UI.Input type="number" value={state.remainingKcal ?? 650} onChange={e=>setState((s:any)=>({...s, remainingKcal:Number(e.target.value||0)}))} />
            </div>
          </div>

          {state.mode!=='Quick' && (<>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs">Goal Preset</label>
                <select className="w-full rounded-xl border px-3 py-2 bg-white dark:bg-gray-900" value={state.goal}
                  onChange={e=>setState((s:any)=>({...s, goal: e.target.value as GoalPreset}))}>
                  <option>Cut (rapid)</option><option>Cut (steady)</option><option>Maintenance while traveling</option>
                </select>
              </div>
              <div>
                <label className="text-xs">Bodyweight (lb)</label>
                <UI.Input type="number" placeholder="e.g., 200" value={state.bodyWeight||''}
                  onChange={e=>setState((s:any)=>({...s, bodyWeight: Number(e.target.value||0)}))}/>
                <p className="text-[11px] text-gray-500">Daily kcal ≈ 11×bw (cut), protein 0.8–1.0×bw.</p>
              </div>
            </div>
          </>)}
        </UI.CardContent>
      </UI.Card>

      <UI.Card className="mb-4">
        <UI.CardHeader>
          <UI.CardTitle>{state.mode==='Quick' ? 'Quick Pick' : 'Top Picks (Ranked)'}</UI.CardTitle>
          <UI.CardDescription>Primary: hit protein with fewer calories. Secondary: fiber, sodium, hidden fats.</UI.CardDescription>
        </UI.CardHeader>
        <UI.CardContent className="space-y-4">
          {ranked.map((p:any)=>(
            <div key={p.rank} className="rounded-xl border p-3 bg-white dark:bg-gray-950/60 border-gray-200 dark:border-gray-800">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs text-gray-500">#{p.rank}</div>
                  <div className="font-semibold">{p.dish.name}</div>
                  <div className="text-xs text-gray-600 dark:text-gray-300">{p.why}</div>
                </div>
                <div className="flex gap-1 flex-wrap">{p.badges?.map((b:string)=><UI.Badge key={b}>{b}</UI.Badge>)}</div>
              </div>
              <div className="mt-2 text-sm"><span className="font-medium">Say this:</span> “{p.script}”.</div>
              <div className="mt-2 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                <div><span className="font-medium">kcal:</span> {p.macros.kcal[0]}–{p.macros.kcal[1]}</div>
                <div><span className="font-medium">Protein:</span> {p.macros.protein[0]}–{p.macros.protein[1]} g</div>
                <div><span className="font-medium">Carbs:</span> {p.macros.carbs[0]}–{p.macros.carbs[1]} g</div>
                <div><span className="font-medium">Fat:</span> {p.macros.fat[0]}–{p.macros.fat[1]} g</div>
                <div><span className="font-medium">Fiber:</span> {p.macros.fiber[0]}–{p.macros.fiber[1]} g</div>
              </div>
            </div>
          ))}
        </UI.CardContent>
      </UI.Card>

      <footer className="text-[11px] text-gray-500 mt-6">
        <p>All client-side; estimates only.</p>
      </footer>
    </div>
  );
};

export default FineDiningCoach;
