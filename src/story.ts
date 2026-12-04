import script from './script.txt?raw';

export type Speaker = 'l' | 'd' | 'z';
export type Line = { id: string; who: Speaker; text: string };
export const names = { l: 'Лёха', d: 'Дима', z: 'Зира' };
export const scenes: Record<string,Line[]> = {};
let section = '';
for (const raw of script.trim().split(/\r?\n/)) {
  if (raw.startsWith('[')) {
    section = raw.slice(1,-1);
    scenes[section] = [];
  } else if (raw.includes('|')) {
    scenes[section].push({ id: section + '-' + scenes[section].length, who: raw[0] as Speaker, text: raw.slice(2) });
  }
}
export const chapters = [
  'Первое поступление','Первичный осмотр объекта Ш-01','Внутреннее устройство учреждения',
  'Второй этаж','Дело о пропавшей картошке','Зира за забором','Соседка из леса',
  'Великая картофельная комиссия','Свободный режим',
];
export const goals = [
  'Познакомиться с хозяином больницы №46','Осмотреть территорию больницы',
  'Изучить первый этаж','Осмотреть восстановленный этаж','Собрать улики и составить заявление',
  'Поговорить с Зирой у забора','Исследовать огород Зиры',
  'Представить результаты у стола комиссии','Гулять по Капаням и выполнять поручения',
];
export const exterior = ['barrel','oven','planks','door','windowOut','facade','woods'];
export const interior = ['stove','pan','potato','foam','windowIn','tools','mop'];
export const loft = ['loftBoards','loftWindow','loftSeat','loftTools'];
export const clues = ['panEmpty','notes','potatoBoards','footprints','movedBasket','pawprints','forestPotato'];
export const gardens = ['zstone','zlabel','zpatch'];
export const required: Record<number,string[]> = {1:exterior,2:interior,3:loft,4:clues,6:gardens};
export const endings = {
  peace:'Картофельное примирение',forestEnd:'Заявление на лес',scandal:'Дипломатический скандал',secretEnd:'Дело №666'
};
export type Ending = keyof typeof endings;
export const achievements: Record<string,string> = {
  arrival:'Первое поступление', tour:'Почётный пациент', engineer:'Почётный инженер Ш-01',
  survived:'Выживший после экскурсии', idea:'ААА, У МЕНЯ ЕСТЬ ИДЕЯ!', meet:'Знакомство с Зирой',
  detective:'Картофельный детектив', report:'Заявление на лешего', six:'Дело №666',
  peace:'Дипломат Капаней', neighbour:'Соседка из леса', up:'Второй этаж существует',
  complete:'Больница работает', barrel:'Бочка изучена', oven:'Тандыр под контролем',
  forest:'Лесной исследователь', allClues:'Все улики найдены', commission:'Великая картофельная комиссия',
  diplomacy:'Мирное сосуществование', resident:'Почётный житель Капаней', archive:'Архив больницы',
  music:'Музыкальная экспертиза', veg:'Огород Зиры', bolt:'Пропавший болт', noise:'Это кто!?'
};
export type XYZ = [number,number,number];
export type Feature = { title:string; pos:XYZ; desc:string; from:number; item?:boolean; note?:boolean; scene?:string; action?:string; task?:string };
const F=(title:string,pos:XYZ,desc:string,from=0,extra:Partial<Feature>={}):Feature=>({title,pos,desc,from,...extra});
export const objects: Record<string,Feature> = {
  barrel:F('Дождевая бочка',[-6,0.9,5],'На ржавом ободке остался след от водостока. На боку мелом написано «Не барабанить».',0,{scene:'barrel'}),
  oven:F('Тандыр',[-5,0.65,10],'Глиняный тандыр стоит на старых кирпичах. Ручку крышки сделали из согнутого прутка.',0,{scene:'oven'}),
  planks:F('Запас досок',[7,0.55,6],'Сосновые обрезки рассортированы по длине. На коротких Лёха оставил пометку «на всё».',0,{scene:'planks'}),
  door:F('Перекошенная дверь',[0,0.9,3.8],'Сосновая дверь на двух старых петлях. Нижний край отполирован порогом.',0,{scene:'door',action:'door'}),
  windowOut:F('Окно снаружи',[-2,1.45,3.9],'Рама из обрезков. В углу стекла приклеен выцветший чертёж.',0,{scene:'windowOut'}),
  facade:F('Фасад второго этажа',[4.8,0.45,10.2],'У нового этажа светлые доски и два свежих раскоса.',0,{scene:'facade'}),
  woods:F('Опушка',[19,0.8,-19],'Листва качается. Под поваленной берёзой видны тропа и старая вывеска.',0,{scene:'woods'}),
  stove:F('Печка',[-3.1,0.8,-2.5],'От чугунной дверцы идёт тёплый воздух. На крючке висит одна перчатка.',0,{scene:'stove'}),
  pan:F('Чугунная сковорода',[-2,1.05,-2.7],'Тяжёлая сковорода возле печки. На ручке белая отметка.',0,{scene:'pan'}),
  potato:F('Вечерняя картошка',[-1.85,0.65,-0.75],'Клубни сложены у стола, рядом пустой совок.',0,{scene:'potato'}),
  foam:F('Пена и поролон',[-3.85,1.35,0.2],'Стена оклеена разными кусками утеплителя. Под одним видна карандашная стрелка.',0,{scene:'foam'}),
  windowIn:F('Окно изнутри',[-2,1.5,3.56],'За стеклом видны бочка и угол грядок. Рама чуть дребезжит от ветра.',0,{scene:'windowIn'}),
  tools:F('Степлер в витрине',[2.85,1,-1.7],'Строительный степлер лежит рядом с отвёрткой. На витрине подпись Димы.',0,{scene:'tools'}),
  mop:F('Почётная швабра',[3.35,1.15,2.7],'Деревянная швабра с самодельной рукояткой от старых граблей.',0,{scene:'mop'}),
  loftBoards:F('Свежая обшивка',[-3.55,4.35,-1.8],'Под светлой обшивкой виден срез старой балки. На торце сохранилась меловая дата.',0,{scene:'loftBoards'}),
  loftWindow:F('Маленькое окно',[-1.8,4.45,3.54],'С этого окна видно двор и лесную тропу до первого поворота.',0,{scene:'loftWindow'}),
  loftSeat:F('Табуретка наверху',[0.75,3.77,2.2],'Одна ножка сделана из старого пола. Остальные ещё пахнут сосной.',0,{scene:'loftSeat',action:'seat'}),
  loftTools:F('Полка со схемой',[3,4.27,-1.8],'На полке нарисованы круг, два штриха и паз. Это места для деталей.',0,{scene:'loftTools',action:'engineer'}),
  panEmpty:F('Улика · пустая сковорода',[-2,1.05,-2.7],'В сковороде сухие листья. Картошку ещё не успели пожарить.',4,{scene:'panEmpty'}),
  notes:F('Улика · блокнот Лёхи',[2.8,1.03,-0.45],'«Нашу корзину я пометил синей бечёвкой. Конец белый от краски».',4,{scene:'notes',note:true}),
  potatoBoards:F('Улика · клубень под досками',[6.5,0.19,7.15],'След волочения проходит по сухой земле рядом с картофелиной.',4,{scene:'potatoBoards'}),
  footprints:F('Улика · следы на дорожке',[3,0.12,12.4],'Подошва Димы отпечаталась рядом с бороздой от корзины.',4,{scene:'footprints'}),
  movedBasket:F('Улика · переставленная корзина',[10,0.48,2.1],'У корзины деревянная ручка. Внутри свежие обрезки.',4,{scene:'movedBasket'}),
  pawprints:F('Улика · следы лап',[16.6,0.15,-15.7],'Цепочка следов идет параллельно ограде и поворачивает в лес.',4,{scene:'pawprints'}),
  forestPotato:F('Улика · картошка у тропы',[29,0.29,-28],'Под мхом клубень, на коре виднеется клочок синей нитки.',4,{scene:'forestPotato'}),
  desk:F('Стол комиссии',[3.9,0.95,9.3],'На столе чистые бланки, карандаш и тяжёлый камень вместо пресс-папье.',0,{action:'desk'}),
  zstone:F('Находка Зиры',[103,0.6,-95],'На плоском камне оставлены два клубня. Синяя нитка совпадает с отметкой в блокноте.',6,{scene:'zstone'}),
  zlabel:F('Дощечка учёта',[106,0.65,-102],'Тёмная ручка и выжженный лист — корзина Зиры. Синяя петля — корзина Лёхи.',6,{scene:'zlabel',note:true}),
  zpatch:F('Картофельная грядка',[116,0.32,-111],'Почва влажная, борозды аккуратные. По краям оставлена дорожка.',6,{scene:'zpatch'}),
  vegStand:F('Стойка для корзин',[106,0.65,-110],'На стойке три метки. Черта — морковь, круг — капуста, точка — картофель.',6,{scene:'vegetables',action:'vegetables'}),
  carrot:F('Корзина моркови',[101,0.38,-105],'Длинные корнеплоды с перистой ботвой.',6,{item:true}),
  cabbage:F('Корзина капусты',[118,0.38,-102],'Круглые плотные кочаны.',6,{item:true}),
  spuds:F('Корзина картофеля',[113,0.38,-113],'Мелкие клубни с сухой землёй на кожуре.',6,{item:true}),
  washer:F('Шайба',[-2.2,3.37,1.85],'Тонкое круглое кольцо.',3,{item:true}),
  bracket:F('Скоба',[7.35,0.28,-1.85],'Стальная скоба с двумя ножками.',3,{item:true}),
  latch:F('Защёлка',[1.9,3.92,-2.35],'Узкая задвижка с продольным пазом.',3,{item:true}),
  lostBolt:F('Длинный болт',[-6.3,0.19,7.65],'Чистый конец резьбы блестит между травинками.',1,{item:true}),
  signNoise:F('Стучащая вывеска',[24.4,0.69,-22.3],'Сухая ветка задевает привязанную к бревну жестянку.',1,{action:'noise'}),
  docWindow:F('Копия заявления',[-2.85,1.16,3.25],'«Заявитель просит признать сквозняк временным жильцом объекта».',2,{note:true}),
  docBox:F('Инвентарная карточка',[-2.8,0.48,-0.95],'«Изделие — мебель. Количество — по обстоятельствам». Карточка оставлена в крышке ящика.',2,{note:true,action:'chest'}),
  docLoft:F('Смета восстановления',[-0.4,4.18,-2.5],'«Доска — 16. Крепёж — сколько найдётся. Срок — до дождя».',3,{note:true}),
  oldBeam:F('Старая балка',[8.9,0.32,1.15],'На торце отметка «−12». Здесь проходила нижняя линия прежней площадки.',3),
  speaker:F('Старая колонка',[2.95,0.6,1.55],'У регулятора три положения. Порядок включения Дима записал на двух бумажках.',2,{action:'music',scene:'music'}),
  dialA:F('Заметка о колонке',[-3.28,1.05,-1.65],'«Сначала — низкий тон. Слева от среднего».',2,{note:true}),
  dialB:F('Вторая заметка',[-6.65,0.83,5.25],'«После низкого — высокий, а в самом конце средний».',2,{note:true}),
  meetingNotice:F('Табличка у калитки',[13.4,1,-9.6],'Место для согласованного расписания ремонта.',6,{action:'diplomacy'}),
  secretNote:F('Лист №666',[-0.8,3.39,-3.15],'Номера 6, 6, 6. Ниже приписка: «Старая балка, за дощатым ящиком».',4,{note:true,scene:'secretnote'}),
  secretBasket:F('Потерянная корзина',[9.55,0.46,-3.5],'Под ветошью корзина с синей петлёй. Внутри половина пропавшей картошки.',4,{scene:'secretbasket',task:'secretNote'}),
  lamp:F('Выключатель',[1.45,1.42,3.45],'Провод уходит вдоль притолоки к лампе.',0,{action:'lamp'}),
  seat:F('Табуретка у печки',[-0.15,0.54,0.8],'На сиденье ещё видна старая краска.',0,{action:'seat'}),
  scooters:F('Два электроскутера',[-6.8,0.68,0.8],'Один заряжается. На другом Лёха меняет заднее крыло. На раме висят ключи.'),
  stream:F('Настил через овраг',[72,0.75,-66],'Под настилом мох и влажные листья. Через овраг проходит короткая тропа.',6,{scene:'zroute'}),
};
export const sides = [
  {id:'survey',title:'Генеральная инвентаризация',text:'Осмотри предметы двора и первого этажа, затем сверись с Лёхой.',deps:[...exterior,...interior], who:'l', done:'surveyDone', from:2},
  {id:'engineer',title:'Инвентаризация второго этажа',text:'Найди шайбу, скобу и защёлку. На полке наверху разложи их по следам.',deps:[],who:'l',done:'engineerDone',from:3},
  {id:'veg',title:'Огород Зиры',text:'Отнеси три овощные корзины к стойке и подбери метку к каждой.',deps:[],who:'z',done:'vegetablesDone',from:6},
  {id:'history',title:'История второго этажа',text:'Сравни обшивку и старую балку. Прочитай смету и обсуди находки с Димой.',deps:['loftBoards','oldBeam','docLoft'],who:'d',done:'historyDone',from:3},
  {id:'noise',title:'Это кто!?',text:'У поваленной берёзы найди источник стука, закрепи вывеску и расскажи Диме.',deps:['quietSign'],who:'d',done:'noiseDone',from:1},
  {id:'archive',title:'Архив больницы',text:'Отыщи карточку в ящике, заявление у окна и смету наверху. Отчитайся Лёхе.',deps:['docBox','docWindow','docLoft'],who:'l',done:'archiveDone',from:2},
  {id:'six',title:'Дело №666',text:'Найди запись и разгадай, где лежит потерянная корзина. Покажи находку Диме.',deps:['secretNote','secretBasket'],who:'d',done:'secretbasket',from:4},
  {id:'bolt',title:'Пропавший болт',text:'Проверь высокую траву между бочкой и тандыром. Отдай болт Лёхе.',deps:['lostBolt'],who:'l',done:'boltDone',from:1},
  {id:'music',title:'Музыкальная экспертиза',text:'По двум заметкам выясни порядок трёх тонов. Настрой колонку.',deps:[],who:'d',done:'musicDone',from:2},
  {id:'diplomacy',title:'Мирное сосуществование',text:'Обсуди с Зирой шум, договорись с Лёхой и закрепи расписание у калитки.',deps:[],who:'z',done:'diplomacyDone',from:6},
] as const;
export type Progress = {
  chapter:number; pos:XYZ; yaw:number; visited:string[]; bag:string[]; choices:string[]; side:string[];
  relation:Record<Speaker,number>; props:Record<string,boolean|XYZ>;
  statement?:{suspect:string; evidence:string[]; incident:string}; ending?:Ending;
  seconds:number; time:number; weather:string;
};
export const empty = ():Progress => ({ chapter:0,pos:[0,0,43],yaw:0,visited:[],bag:[],choices:[],side:[],relation:{l:0,d:0,z:0},props:{},seconds:0,time:16.5,weather:'Ясно' });
export function conclusions(state: Progress, evidence:string[]): Ending[] {
  const has = (id:string) => state.visited.includes(id);
  const supported = evidence.some(id=>id==='zlabel'||id==='zstone') && evidence.some(id=>id==='notes'||id==='movedBasket'||id==='forestPotato');
  const results: Ending[] = ['forestEnd','scandal'];
  if (supported) results.unshift('peace');
  if ([...exterior,...interior,...loft,'secretNote','secretBasket'].every(has) && evidence.includes('secretBasket')) results.push('secretEnd');
  return results;
}
export const visitDocument = 'КАПАНЕВСКАЯ БОЛЬНИЦА №46\n\nОбъект Ш-01.\n\nПервичный осмотр завершён. Посетитель ознакомлен с устройством учреждения и допущен к дальнейшему пребыванию на территории.';
