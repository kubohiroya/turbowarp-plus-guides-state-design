"""Build from the locked Structured Data sample. Pass the sample path as argv[1]."""
import hashlib
import json
from pathlib import Path
import sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

source = Path(sys.argv[1])
if hashlib.sha256(source.read_bytes()).hexdigest() != '36ee0d666243133dec17707bf1795f4be8fb688df2de3f9c953857b8bb086509':
    raise ValueError('Unexpected sample version')
with ZipFile(source) as sample:
    project = json.loads(sample.read('project.json'))
stage = project['targets'][0]
project['targets'] = [stage]
ops = 'kubohiroyastructureddata_'
variables = stage['variables'] = {k: [k, 0] for k in '方式 探す数 左 右 i j 値 隣 位置 比較回数 配列'.split()}
variables['方式'][1] = 1
variables['探す数'][1] = 2
blocks = stage['blocks'] = {}
stage['comments'] = {}
stage['lists'] = {}
stage['broadcasts'] = {}


def block(op, fields=None, mutation=None, **args):
    key = 'b' + str(len(blocks))
    inputs = {}
    node = blocks[key] = dict(opcode=op, next=None, parent=None, inputs=inputs,
                              fields=fields or {}, shadow=False, topLevel=False)
    if mutation:
        node['mutation'] = mutation
    for name, v in args.items():
        if isinstance(v, tuple):
            child = v[0]
            blocks[child]['parent'] = key
            boolean = name in ('CONDITION','OPERAND','OPERAND1','OPERAND2') and op in (
                'control_if','control_if_else','control_repeat_until','operator_or','operator_and','operator_not')
            inputs[name] = [2, child] if boolean or name.startswith('SUBSTACK') else [3, child, [10,'']]
        elif v in variables:
            inputs[name] = [3, [12,v,v], [10,'']]
        else:
            inputs[name] = [1, [4 if isinstance(v,int) else 10, str(v)]]
    return (key,)


def stack(*items):
    for (a,), (b,) in zip(items,items[1:]):
        blocks[a]['next'] = b
        blocks[b]['parent'] = a
    return items[0]


def script(x,y,*items):
    blocks[stack(*items)[0]].update(topLevel=True,x=x,y=y)


def mutation(name):
    return dict(tagName='mutation',children=[],proccode=name,argumentids='[]',warp='false')


def define(x,y,name,*items):
    proto = block('procedures_prototype',mutation=dict(mutation(name),argumentnames='[]',argumentdefaults='[]'))
    blocks[proto[0]]['shadow'] = True
    head = block('procedures_definition',custom_block=proto)
    blocks[head[0]]['inputs']['custom_block'] = [1,proto[0]]
    script(x,y,head,*items)


def call(name):
    return block('procedures_call',mutation=mutation(name))


def put(k,v):
    return block('data_setvariableto',{'VARIABLE':[k,k]},VALUE=v)


def inc(k,v=1):
    return block('data_changevariableby',{'VARIABLE':[k,k]},VALUE=v)


def cmp(op,a,b):
    return block('operator_'+op,OPERAND1=a,OPERAND2=b)


def plus(a,b):
    return block('operator_add',NUM1=a,NUM2=b)


def read(index):
    path = block('operator_join',STRING1='$[',STRING2=block('operator_join',STRING1=index,STRING2=']'))
    return block(ops+'getTextAtPath',NAME='A',PATH=path)


def branch(condition,yes,no):
    return block('control_if_else',CONDITION=condition,SUBSTACK=yes,SUBSTACK2=no)


# Leave room for arguments shown on the right (the editor's automatic argument layout).
for i in range(1,4):
    script(20,740+140*i,block('event_whenkeypressed',{'KEY_OPTION':[str(i),None]}),put('方式',i))
script(20,20,block('event_whenflagclicked'),put('比較回数',0),put('位置',-1),
       branch(cmp('equals','方式',2),block(ops+'parseJson',NAME='A',TEXT='[1,2,3,3]'),
              block(ops+'parseJson',NAME='A',TEXT='[3,1,3,2]')),
       branch(cmp('equals','方式',3),call('隣を比べて整列'),call('2通りの探索')),
       put('配列',block(ops+'toJson',NAME='A')))
mid = block('operator_mathop',{'OPERATOR':['floor',None]},
            NUM=block('operator_divide',NUM1=plus('左','右'),NUM2=2))
define(620,20,'2通りの探索',put('左',0),put('右',3),
       block('control_repeat_until',CONDITION=cmp('or',cmp('gt','左','右'),cmp('gt','位置',-1)),
             SUBSTACK=stack(branch(cmp('equals','方式',2),put('i',mid),put('i','左')),
                            call('i番を読む'),call('探す数と比べる'))))
define(620,740,'探す数と比べる',inc('比較回数'),
       branch(cmp('equals','値','探す数'),put('位置','i'),
              branch(cmp('and',cmp('equals','方式',2),cmp('gt','値','探す数')),
                     put('右',plus('i',-1)),put('左',plus('i',1)))))
define(620,1390,'i番を読む',put('値',read('i')))
define(1450,20,'隣を比べて整列',put('右',3),
       block('control_repeat',TIMES=3,SUBSTACK=stack(put('i',0),
             block('control_repeat',TIMES='右',SUBSTACK=stack(call('i番を読む'),put('j',plus('i',1)),
                   put('隣',read('j')),inc('比較回数'),
                   block('control_if',CONDITION=cmp('gt','値','隣'),SUBSTACK=call('交換')),inc('i'))),
             inc('右',-1))))
define(1450,960,'交換',block(ops+'swapItems',NAME='A',PATH='$',A='i',B='j'))
svg = """<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360">
<rect width="480" height="360" fill="#edf6f7"/>
<g font-family="sans-serif" fill="#133552">
<text x="24" y="40" font-size="21">配列 A を観察しよう</text>
<text x="24" y="79" font-size="16">1 線形探索　2 二分探索　3 整列</text>
<text x="24" y="107" font-size="15">数字キーで選んでから緑の旗を押そう。</text>
<text x="24" y="320" font-size="14">位置は0始まり。見つからない時と整列時は −1。</text>
</g></svg>""".encode()
asset = hashlib.md5(svg,usedforsecurity=False).hexdigest()
stage['currentCostume'] = 0
stage['costumes'] = [dict(assetId=asset,name='観察',dataFormat='svg',md5ext=asset+'.svg',
                          rotationCenterX=240,rotationCenterY=180,bitmapResolution=1)]
project['monitors'] = [dict(id=k,mode='default',opcode='data_variable',params={'VARIABLE':k},
    spriteName=None,value=variables[k][1],width=0,height=0,x=24,y=130+i*32,
    visible=True,sliderMin=0,sliderMax=10,isDiscrete=True)
    for i,k in enumerate(['方式','探す数','位置','比較回数','配列'])]
out = Path(__file__).resolve().parents[1]/'docs/algorithms/observe.sb3'
with ZipFile(out,'w') as z:
    z.writestr(ZipInfo('project.json'),json.dumps(project,ensure_ascii=False).encode(),ZIP_DEFLATED)
    z.writestr(ZipInfo(asset+'.svg'),svg,ZIP_DEFLATED)
