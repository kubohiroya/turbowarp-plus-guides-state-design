// SPDX-License-Identifier: MPL-2.0
// 会話の「補足」から Plus Editor で開く見本の作品を作る：npm run build:samples
// 機能拡張のブロックは、練習用スプライトに入れられないので、別の作品にしている。図（figures:blocks）もこの作品から描く。
import {createHash} from 'node:crypto';
import {mkdir, writeFile} from 'node:fs/promises';
import {strToU8, zipSync} from 'fflate';

const id = 'kubohiroyanamedvalues', extension = 'https://cdn.jsdelivr.net/npm/@kubohiroya/turbowarp-named-values@0.3.0/dist/turbowarp-named-values.js';
const block = (opcode, parent, inputs = {}, fields = {}, more = {}) => ({opcode, next: null, parent, inputs,
    fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, Array.isArray(v) ? v : [v, null]])), shadow: false, topLevel: parent === null, ...more});
const text = value => [1, [10, value]];

const blank = strToU8('<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"/>');
const assetId = createHash('md5').update(blank).digest('hex');
const costume = {name: 'blank', assetId, md5ext: assetId + '.svg', dataFormat: 'svg', bitmapResolution: 1, rotationCenterX: 1, rotationCenterY: 1};
const base = {variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {}, currentCostume: 0, costumes: [costume], sounds: [], volume: 100};
export async function writeSample(file, name, {blocks, variables = {}}) {
    const project = {targets: [
        {...base, isStage: true, name: 'Stage', layerOrder: 0, tempo: 60, videoTransparency: 50, videoState: 'off', textToSpeechLanguage: null},
        {...base, isStage: false, name, variables, blocks, layerOrder: 1, visible: true, x: 0, y: 0, size: 100, direction: 90, draggable: false, rotationStyle: 'all around'}
    ], monitors: [], extensions: [id], extensionURLs: {[id]: extension}, meta: {semver: '3.0.0', vm: '0.2.0', agent: 'Pura and Moko / sample'}};
    await mkdir(new URL('./', file), {recursive: true});
    await writeFile(file, zipSync({'project.json': strToU8(JSON.stringify(project)), [costume.md5ext]: blank}, {mtime: new Date(1980, 0, 1)}));
}

// 状態の値を選択肢として宣言し、変数に入れる値をメニューから選ぶ。
const op = name => id + '_' + name;
for (const [folder, w] of Object.entries({
    'docs/': {name: 'Sample', variable: '状態', set: '状態の種類', values: '待機,移動,終了', pick: '移動'},
    'docs/en/': {name: 'Sample', variable: 'state', set: 'states', values: 'waiting,moving,finished', pick: 'moving'}
})) {
    await writeSample(new URL('../' + folder + 'samples/choices.sb3', import.meta.url), w.name, {variables: {state: [w.variable, '']}, blocks: {
        choices: block(op('defineChoices'), null, {NAME: text(w.set), TEXT: text(w.values), SEPARATOR: text(',')}, {}, {x: 40, y: 60}),
        flag: {...block('event_whenflagclicked', null, {}, {}, {x: 40, y: 160}), next: 'set'},
        set: block('data_setvariableto', 'flag', {VALUE: [3, 'pick', [10, '']]}, {VARIABLE: [w.variable, 'state']}),
        pick: block(op('choice'), 'set', {}, {CHOICE: `${w.set}: ${w.pick}`})
    }});
}
