import {createHash} from 'node:crypto';
import {strToU8} from 'fflate';

function addSprite(project: any, files: Record<string, Uint8Array>, layer: number,
  name: string, blocks: Blocks, size = 50, variables = {}) {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><path d="M30 2 37 21 58 22 42 36 48 57 30 45 12 57 18 36 2 22 23 21Z" fill="#ffc857" stroke="#ad6b20" stroke-width="2"/></svg>';
  const assetId = createHash('md5').update(svg).digest('hex'), md5ext = assetId + '.svg';
  files[md5ext] = strToU8(svg);
  project.targets.splice(1, 0, {isStage: false, name, variables, lists: {}, broadcasts: {},
    blocks, comments: {}, currentCostume: 0,
    costumes: [{name: '星', assetId, md5ext, dataFormat: 'svg', rotationCenterX: 30, rotationCenterY: 30}],
    sounds: [], volume: 100, layerOrder: layer, visible: false, x: 0, y: 0, size,
    direction: 90, draggable: false, rotationStyle: "don't rotate"});
}

type Blocks = Record<string, unknown>;

function script(blocks: Blocks, id: string, opcode: string, next: string | null,
  parent: string | null, inputs = {}, fields = {}, position?: [number, number], shadow = false) {
  blocks[id] = {opcode, next, parent, inputs, fields, shadow, topLevel: !!position,
    ...(position ? {x: position[0], y: position[1]} : {})};
}
const text = (s: string) => [1, [10, s]];
const number = (n: number) => [1, [4, String(n)]];
const value = (label: string, id: string) => [3, [12, label, id], [10, '']];

export function addPractice(project: any, files: Record<string, Uint8Array>, layer: number) {
  const stage = project.targets.find((target: any) => target.isStage);
  stage.variables['practice-score'] = ['得点', 0];
  stage.lists['practice-log'] = ['取得記録', []];
  const score = {VARIABLE: ['得点', 'practice-score']};
  const log = {LIST: ['取得記録', 'practice-log']};
  const b = stage.blocks;
  for (const [key, x, opcode, fields] of [
    ['r', 40, 'data_setvariableto', {}], ['a', 400, 'data_changevariableby', {}], ['flag', 730, 'data_setvariableto', {}],
  ] as const) {
    const hat = 'state-' + key, update = hat + '-update', tail = hat + '-log';
    script(b, hat, key === 'flag' ? 'event_whenflagclicked' : 'event_whenkeypressed',
      update, null, {}, {...fields, ...(key === 'flag' ? {} : {KEY_OPTION: [key, null]})}, [x, 660]);
    script(b, update, opcode, tail, hat, {VALUE: number(key === 'a' ? 1 : 0)}, score);
    script(b, tail, key === 'a' ? 'data_addtolist' : 'data_deletealloflist', null, update,
      key === 'a' ? {ITEM: text('星')} : {}, log);
  }
  const blocks: Blocks = {};
  const life = {VARIABLE: ['寿命', 'practice-lifetime']};
  script(blocks, 'state-clones', 'event_whenkeypressed', 'state-x0', null, {}, {KEY_OPTION: ['g', null]}, [40, 40]);
  for (const [index, [x, duration]] of [[-95, 0.5], [0, 1.1], [95, 1.7]].entries()) {
    const go = 'state-x' + index, set = 'state-life' + index, clone = 'state-make' + index, menu = 'state-option' + index;
    script(blocks, go, 'motion_gotoxy', set, index === 0 ? 'state-clones' : 'state-make' + (index - 1), {X: number(x), Y: number(8)});
    script(blocks, set, 'data_setvariableto', clone, go, {VALUE: number(duration)}, life);
    script(blocks, clone, 'control_create_clone_of', index < 2 ? 'state-x' + (index + 1) : null, set, {CLONE_OPTION: [1, menu]});
    script(blocks, menu, 'control_create_clone_of_menu', null, clone, {}, {CLONE_OPTION: ['_myself_', null]}, undefined, true);
  }
  script(blocks, 'state-cloned', 'control_start_as_clone', 'state-show', null, {}, {}, [490, 40]);
  script(blocks, 'state-show', 'looks_show', 'state-wait', 'state-cloned');
  script(blocks, 'state-wait', 'control_wait', 'state-delete', 'state-show', {DURATION: value('寿命', 'practice-lifetime')});
  script(blocks, 'state-delete', 'control_delete_this_clone', null, 'state-wait');
  addSprite(project, files, layer, '星の個体', blocks, 65, {'practice-lifetime': ['寿命', 0]});
}
