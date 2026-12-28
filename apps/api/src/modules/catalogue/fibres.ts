import type { Language } from '../../languages.js'

/**
 * Every fibre that a label may name, in the order of Annex I of Regulation (EU) No 1007/2011. Its English and French names
 * are from there, and the Arabic ones are ours. Asbestos stands in it too, but nobody may sell it. The database keeps the
 * code on the left, so a code never changes.
 */
const FIBRES = {
  wool: ['صوف', 'laine', 'wool'],
  alpaca: ['ألبكة', 'alpaga', 'alpaca'],
  llama: ['وبر اللاما', 'lama', 'llama'],
  camel: ['وبر الإبل', 'chameau', 'camel'],
  cashmere: ['كشمير', 'cachemire', 'cashmere'],
  mohair: ['موهير', 'mohair', 'mohair'],
  angora: ['أنغورا', 'angora', 'angora'],
  vicuna: ['فيكونيا', 'vigogne', 'vicuna'],
  yak: ['وبر الياك', 'yack', 'yak'],
  guanaco: ['غواناكو', 'guanaco', 'guanaco'],
  cashgora: ['كاشغورا', 'cashgora', 'cashgora'],
  beaver: ['وبر القندس', 'castor', 'beaver'],
  otter: ['وبر القضاعة', 'loutre', 'otter'],
  'animal-hair': ['شعر حيواني', 'poil', 'animal hair'],
  horsehair: ['شعر الخيل', 'crin', 'horsehair'],
  silk: ['حرير', 'soie', 'silk'],
  cotton: ['قطن', 'coton', 'cotton'],
  kapok: ['كابوك', 'capoc', 'kapok'],
  linen: ['كتان', 'lin', 'linen'],
  hemp: ['قنب', 'chanvre', 'true hemp'],
  jute: ['جوت', 'jute', 'jute'],
  abaca: ['أباكا', 'abaca', 'abaca'],
  alfa: ['حلفاء', 'alfa', 'alfa'],
  coir: ['ألياف جوز الهند', 'coco', 'coir'],
  broom: ['ألياف الوزال', 'genêt', 'broom'],
  ramie: ['رامي', 'ramie', 'ramie'],
  sisal: ['سيزال', 'sisal', 'sisal'],
  sunn: ['قنب الصن', 'sunn', 'sunn'],
  henequen: ['هينيكين', 'henequen', 'henequen'],
  maguey: ['ماغي', 'maguey', 'maguey'],
  acetate: ['أسيتات', 'acétate', 'acetate'],
  alginate: ['ألجينات', 'alginate', 'alginate'],
  cupro: ['كوبرو', 'cupro', 'cupro'],
  modal: ['مودال', 'modal', 'modal'],
  protein: ['ألياف بروتينية', 'protéinique', 'protein'],
  triacetate: ['ثلاثي الأسيتات', 'triacétate', 'triacetate'],
  viscose: ['فسكوز', 'viscose', 'viscose'],
  acrylic: ['أكريليك', 'acrylique', 'acrylic'],
  chlorofibre: ['ألياف كلورية', 'chlorofibre', 'chlorofibre'],
  fluorofibre: ['ألياف فلورية', 'fluorofibre', 'fluorofibre'],
  modacrylic: ['موداكريليك', 'modacrylique', 'modacrylic'],
  polyamide: ['بولياميد', 'polyamide', 'polyamide'],
  aramid: ['أراميد', 'aramide', 'aramid'],
  polyimide: ['بوليميد', 'polyimide', 'polyimide'],
  lyocell: ['ليوسل', 'lyocell', 'lyocell'],
  polylactide: ['بوليلاكتيد', 'polylactide', 'polylactide'],
  polyester: ['بوليستر', 'polyester', 'polyester'],
  polyethylene: ['بولي إيثيلين', 'polyéthylène', 'polyethylene'],
  polypropylene: ['بولي بروبيلين', 'polypropylène', 'polypropylene'],
  polycarbamide: ['بولي كارباميد', 'polycarbamide', 'polycarbamide'],
  polyurethane: ['بولي يوريثان', 'polyuréthane', 'polyurethane'],
  vinylal: ['فينيلال', 'vinylal', 'vinylal'],
  trivinyl: ['ثلاثي الفينيل', 'trivinyl', 'trivinyl'],
  elastodiene: ['إيلاستودايين', 'élastodiène', 'elastodiene'],
  elastane: ['إيلاستين', 'élasthanne', 'elastane'],
  'glass-fibre': ['ألياف زجاجية', 'verre textile', 'glass fibre'],
  elastomultiester: ['إيلاستوملتي إستر', 'élastomultiester', 'elastomultiester'],
  elastolefin: ['إيلاستوليفين', 'élastoléfine', 'elastolefin'],
  melamine: ['ميلامين', 'mélamine', 'melamine'],
  metal: ['معدن', 'métal', 'metal'],
  paper: ['ورق', 'papier', 'paper'],
  'polypropylene-polyamide': [
    'بولي بروبيلين/بولياميد ثنائي المكوّن',
    'bicomposant polypropylène/polyamide',
    'polypropylene/polyamide bicomponent',
  ],
  polyacrylate: ['بولي أكريلات', 'polyacrylate', 'polyacrylate'],
} satisfies Record<string, [ar: string, fr: string, en: string]>

const names = new Map(
  Object.entries(FIBRES).map(([code, [ar, fr, en]]): [string, Record<Language, string>] => [code, { ar, fr, en }]),
)

export const fibreCodes = [...names.keys()]

export const fibreName = (code: string, language: Language): string => {
  const name = names.get(code)
  if (!name) throw new Error(`"${code}" is no fibre of the list`)
  return name[language]
}
