// 道具の定義（値段・大きさ・物理の数）。数字は全部ゲームの中だけの架空の設定
// kind: crush=押されてつぶれながら吸収（床に固定・つぶれ切ったら外れる）
//       spring=縮んで力をためる（ためた力は押し返す）／person=おっさん（列車の前で踏ん張って一緒に滑る）
//       chute=パラシュート（通ったら後ろで開く）／rocket=逆噴射（通ったら一定時間噴く）
//       field=範囲の中で力（glue 粘る・magnet 非接触の制動・fan 逆風）／tether=台座とつなぐ（rubber 伸びる・chain 伸びない）
export const ITEMS = {
  tire:     { cost: 5,  kind: 'crush', cat: 'soft', len: 1.4, Fy0: 0.30e6, Fy1: 0.80e6, stroke: 1.0, Fp: 60e3, cap: 5, hard: 0.18, eject: 'scatter' },
  mattress: { fast: .5, slow: 1.4, cost: 10, kind: 'crush', cat: 'soft', len: 2.4, Fy0: 0.30e6, Fy1: 0.90e6, stroke: 1.6, Fp: 90e3, cap: 12, hard: 0.06, eject: 'flop' },
  concrete: { cost: 8,  kind: 'crush', cat: 'hard', len: 1.2, Fy0: 2.40e6, Fy1: 2.40e6, stroke: 0.4, Fp: 220e3, cap: 13, hard: 0.85, eject: 'shatter' },
  spring:   { cost: 12, kind: 'spring', cat: 'hard', len: 4.2, k: 0.203e6, stroke: 3.8, back: 0.72, hard: 0.22, eject: 'launch' },
  chute:    { cost: 18, kind: 'chute', cat: 'mount', len: 1, cd: 40, open: 0.7, max: 2 },
  oyaji:    { cost: 2,  kind: 'person', cat: 'people', len: 0.8, F: 40e3, cap: 1.2, tmin: 1.5, tmax: 3.5, vLow: 30 / 3.6, lowMul: 2, hard: 0.02 },
  car:      { cost: 14, kind: 'crush', cat: 'hard', len: 4.2, Fy0: 0.60e6, Fy1: 1.00e6, stroke: 2.0, Fp: 120e3, cap: 12, hard: 0.32, eject: 'tumble' },
  tank:     { cost: 9,  kind: 'crush', cat: 'soft', len: 2.0, Fy0: 1.00e6, Fy1: 1.00e6, stroke: 1.2, Fp: 100e3, cap: 9, hard: 0.10, eject: 'burst', burstAt: 'crush' },
  balloon:  { cost: 6,  kind: 'crush', cat: 'soft', len: 2.6, Fy0: 0.20e6, Fy1: 1.00e6, stroke: 2.4, hard: 0.02, eject: 'pop' },
  rubber:   { cost: 10, kind: 'tether', cat: 'tie', len: 1, slack: 8, k: 13e3, breakF: 2.6e5, back: 0.7, hard: 0.05 },
  chain:    { cost: 12, kind: 'tether', cat: 'tie', len: 1, slack: 8, k: 2.0e6, breakF: 3.0e6, back: 0.0, hard: 0.6, plastic: 0.4e6, plastMax: 10 },
  suction:  { cost: 7,  kind: 'crush', cat: 'tie', len: 1.4, Fy0: 0.15e6, Fy1: 0.15e6, stroke: 12, hard: 0.04, eject: 'peel', grab: 1 },
  glue:     { cost: 6,  kind: 'field', cat: 'field', len: 5, field: 'glue', c: 12e3, range: 5 },
  magnet:   { cost: 16, kind: 'field', cat: 'field', len: 2, field: 'magnet', c: 8e3, range: 6 },
  fan:      { cost: 15, kind: 'field', cat: 'field', len: 2, field: 'fan', F: 60e3, wind: 25, range: 30, Fy0: 0.2e6, Fy1: 0.2e6, stroke: 0.6 },
  rocket:   { cost: 24, kind: 'rocket', cat: 'mount', len: 1, thrust: 80e3, burn: 3.0, max: 1 },
}
// 画面に出すのは8種（2026-12-21 本人「置く物の選択肢も多すぎる」）。ほかの定義は古い保存と検査のために残す
export const ORDER = ['oyaji', 'tire', 'mattress', 'concrete', 'chute', 'fan', 'rubber', 'rocket']
export const CATS = { all: ORDER, soft: ['tire', 'mattress', 'tank', 'balloon'], hard: ['concrete', 'spring', 'car'], people: ['oyaji'], tie: ['rubber', 'chain', 'suction'], field: ['glue', 'magnet', 'fan'], mount: ['chute', 'rocket'] }
