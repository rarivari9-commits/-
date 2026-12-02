// Editorial content only. Long paragraphs are paginated by rulebook.js using
// the rendered paper size; do not add HTML or manually chop a biography.
export const BOOK_TEXT = {
  origin: [], occupation: [], biography: [], connections: [],
  combat: [], magic: [], peaceful: [], equipment: [],
  goal: [], play: [], other: [],
};

export const BOOK_CHAPTERS = [
  {id:'appearance',label:'ОБЛИК',number:'I',color:'#8c6948'},
  {id:'nature',label:'НРАВ',number:'II',color:'#7e3b36'},
  {id:'path',label:'ПУТЬ',number:'III',color:'#566747'},
  {id:'craft',label:'РЕМЕСЛО',number:'IV',color:'#4b5f65'},
  {id:'game',label:'ИГРА',number:'V',color:'#786049'},
];

const title=(chapter,subtitle='')=>({type:'heading',chapter,subtitle});
const leafTitle=(chapter,label)=>({type:'leafTitle',chapter,label});
const engraving=id=>({type:'engraving',id});
const field=(key,label,lines,text)=>[
  {type:'fieldTitle',label},
  ...(text[key]?.length?text[key].map(value=>({type:'paragraph',text:String(value)})):[{type:'rules',lines}]),
];

/** Each section starts on a new spread. IDs must survive editorial changes. */
export function createBookSections(config={},nature={},text=BOOK_TEXT) {
  const ch=config.character||{};
  return [
    {id:'appearance:overview',chapter:'appearance',label:'Облик',left:[title('appearance'),{type:'card'},{type:'caption',text:ch.fullName}],right:[leafTitle('appearance','ОБЛИК'),{type:'facts',values:[['Имя',ch.name],['Народ',ch.people],['Пол',ch.gender],['Возраст',ch.age,ch.apparentAge]]},{type:'photo',src:config.images?.gallery?.[0]?.src,alt:config.images?.gallery?.[0]?.alt}]},
    {id:'nature:overview',chapter:'nature',label:'Нрав',left:[title('nature'),{type:'stamp',id:'nature'},{type:'fieldTitle',label:'Характер'},{type:'paragraph',text:nature.character}],right:[leafTitle('nature','НРАВ'),{type:'fieldTitle',label:'Сильные стороны'},{type:'paragraph',text:nature.strengths},{type:'fieldTitle',label:'Слабости'},{type:'paragraph',text:nature.weaknesses}]},
    {id:'path:overview',chapter:'path',label:'Происхождение и связи',left:[title('path'),{type:'card'},engraving('path'),{type:'sectionLink',target:'path:biography',label:'Биография'}],right:[leafTitle('path','ПУТЬ'),...field('origin','Родом из / живёт в',3,text),...field('occupation','Род занятий',3,text),...field('connections','Связи',4,text)]},
    {id:'path:biography',chapter:'path',label:'Биография',left:[title('path','Биография'),...field('biography','Биография',13,text)],right:!text.biography?.length?[leafTitle('path','БИОГРАФИЯ'),{type:'rules',lines:18}]:[]},
    {id:'craft:overview',chapter:'craft',label:'Боевые навыки и магия',left:[title('craft'),engraving('craft'),...field('combat','Боевые навыки',5,text)],right:[leafTitle('craft','РЕМЕСЛО'),...field('magic','Магия',12,text),{type:'sectionLink',target:'craft:skills',label:'Мирные навыки и личные вещи'}]},
    {id:'craft:skills',chapter:'craft',label:'Навыки и личные вещи',left:[title('craft','Мирные навыки'),...field('peaceful','Мирные навыки',13,text)],right:[leafTitle('craft','ЛИЧНЫЕ ВЕЩИ'),...field('equipment','Вооружение и личные вещи',15,text)]},
    {id:'game:overview',chapter:'game',label:'Игра',left:[title('game'),engraving('game'),...field('goal','Цель персонажа',4,text)],right:[leafTitle('game','ИГРА'),...field('play','Что хотите отыграть',5,text),...field('other','Прочее',6,text)]},
  ];
}

/** Find the largest word prefix accepted by an actual layout measurement. */
export function fitParagraphWords(words, fits) {
  let low=1,high=words.length,best=0;
  while(low<=high){const middle=(low+high)>>1;if(fits(words.slice(0,middle).join(' '))){best=middle;low=middle+1;}else high=middle-1;}
  return best;
}
