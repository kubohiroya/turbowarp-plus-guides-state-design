import type {Figure} from '../scripts/visual.ts';

export const figures = {
  "model": {title: "一つの値に一つの意味", type: "compare",
    cards: [["得点", "プレイヤーの結果"], ["寿命", "各星が消えるまで"], ["確認場所", "表示と判断を分ける"]]},
  "scope": {title: "値が見える範囲", type: "compare",
    cards: [["全体の得点", "ステージと各スプライト"], ["星の寿命", "スプライト専用"], ["同じ名前でも", "変数の持ち主を確かめる"]]},
  "lists": {title: "一つの値と順序のある記録", type: "compare",
    cards: [["得点", "合計を一つの値に"], ["取得順", "青 → 黄 → 緑"], ["リスト", "1 番目から順に残す"]]},
  "owners": {title: "読む側と書く側", type: "flow",
    cards: [["星", "取得を知らせる"], ["得点の担当", "受け取って加点する"], ["表示", "得点を読んで見せる"]]},
  "reset": {title: "開始とやり直しをそろえる", type: "merge",
    cards: [["緑の旗", "得点を 0"], ["R キー", "得点と取得記録も初期化"], ["確認", "開始直後に前回の値がない"]]},
  "clones": {title: "同時に出た星の違い", type: "compare",
    cards: [["全体", "得点を共有"], ["先に出た星", "残り 1 秒"], ["後から出た星", "残り 2 秒"]]},
} satisfies Record<string, Figure>;
