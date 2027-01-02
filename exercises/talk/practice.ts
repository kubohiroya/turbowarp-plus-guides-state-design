// SPDX-License-Identifier: MPL-2.0
import {SpriteBuilder, block, named, clone, wait} from '@kubohiroya/turbowarp-plus-guides-template/src/talk-sprite-builder.mjs';
export function createPractice(unit: string, title: string) {
    const b = new SpriteBuilder('state-design-' + unit, title);
    b.variable('得点'); b.variable('寿命', 2); b.list('取得記録');
    // Named blocks let lesson lines point at them: {block: reset}.
    b.stack([named('reset', b.key('r')), b.set('得点', 0), b.clear('取得記録')]);
    b.stack([named('score', b.key('a')), named('change', b.change('得点', 1)),
        named('record', b.add('取得記録', block('operator_join', {STRING1: '取得:', STRING2: b.read('得点')})))], 30, 252);
    b.stack([named('key', b.key('g')), block('looks_hide'), block('motion_gotoxy', {X: -80, Y: 0}), b.set('寿命', 2), clone(),
        block('motion_gotoxy', {X: 80, Y: 0}), b.set('寿命', 4), clone()], 500, 40);
    b.stack([named('cloned', block('control_start_as_clone')), block('looks_show'), block('control_wait', {DURATION: b.read('寿命')}), block('control_delete_this_clone')], 500, 494);
    b.note('この練習の変数・リストはスプライト専用です。Rは得点と記録を初期化、Aは1点と記録1件を追加。Gのクローンは寿命2秒と4秒をそれぞれ引き継ぎます。全体共有の変数とは設計上の役割を分けて考えます。',
        {x: 30, y: 454, width: 425, height: 216});
    return {target: b.target, check: {key: 'a', variables: {'得点': 1}, lists: {'取得記録': ['取得:1']}}};
}
