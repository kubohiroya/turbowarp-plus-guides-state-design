"""Generate a deterministic, editable Scratch project with standard blocks."""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo

blocks = {}
variables = {k:[k,0] for k in ['時点','明るさ','しきい値','幅','点灯','状態']}
samples = [42,49,51,48,-1,52,57,50,43,60]
lists = {'input':['入力',samples], 'output':['点灯記録',[]]}


def block(op,fields=None,**args):
    key = 'b'+str(len(blocks))
    slots = {}
    blocks[key] = dict(opcode=op,inputs=slots,fields=fields or {},parent=None,next=None,shadow=False,topLevel=False)
    for name,v in args.items():
        if isinstance(v,tuple):
            child, = v
            blocks[child]['parent'] = key
            slots[name] = [2,child] if name.startswith('SUBSTACK') or name=='CONDITION' else [3,child,[10,'']]
        elif v in variables:
            slots[name] = [3,[12,v,v],[10,'']]
        else:
            slots[name] = [1,[4 if isinstance(v,int) else 10,str(v)]]
    return (key,)


def chain(*nodes):
    for (a,),(b,) in zip(nodes,nodes[1:]):
        blocks[a]['next'] = b
        blocks[b]['parent'] = a
    return nodes[0]


def put(k,v):
    return block('data_setvariableto',{'VARIABLE':[k,k]},VALUE=v)


def compare(op,x,y):
    return block('operator_'+op,OPERAND1=x,OPERAND2=y)


def script(x,*nodes):
    blocks[chain(*nodes)[0]].update(topLevel=True,x=x,y=30)


source = {'LIST':['入力','input']}
log = {'LIST':['点灯記録','output']}
script(25,block('event_whenflagclicked'),put('しきい値',50),put('幅',5),put('時点',0),
       put('明るさ',-1),put('点灯',0),put('状態','開始前'),block('data_deletealloflist',log))
script(460,block('event_whenkeypressed',{'KEY_OPTION':['space',None]}),
       block('control_if',CONDITION=compare('lt','時点',block('data_lengthoflist',source)),
             SUBSTACK=chain(block('data_changevariableby',{'VARIABLE':['時点','時点']},VALUE=1),
               put('明るさ',block('data_itemoflist',source,INDEX='時点')),
               block('control_if_else',CONDITION=compare('lt','明るさ',0),
                     SUBSTACK=put('状態','欠測・維持'),
                     SUBSTACK2=chain(put('状態','計測'),
                        block('control_if',CONDITION=compare('lt','明るさ',
                            block('operator_subtract',NUM1='しきい値',NUM2='幅')),SUBSTACK=put('点灯',1)),
                        block('control_if',CONDITION=compare('gt','明るさ',
                            block('operator_add',NUM1='しきい値',NUM2='幅')),SUBSTACK=put('点灯',0)))),
               block('data_addtolist',log,ITEM='点灯'))))
svg = """<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360">
<rect width="480" height="360" fill="#16344a"/>
<g fill="#fff" font-family="sans-serif">
<text x="16" y="32" font-size="19">上映会の照明　1 は点灯、0 は消灯</text>
<text x="16" y="306" font-size="14">緑の旗で初期化。スペースで次の入力を読む。</text>
<text x="16" y="335" font-size="14">−1 は欠測。境界の間では前の状態を保つ。</text>
</g></svg>""".encode()
asset = hashlib.md5(svg,usedforsecurity=False).hexdigest()
stage = dict(isStage=True,name='Stage',variables=variables,lists=lists,broadcasts={},blocks=blocks,
             comments={},currentCostume=0,sounds=[],volume=100,layerOrder=0,tempo=60,
             videoTransparency=50,videoState='off',textToSpeechLanguage=None,
             costumes=[dict(name='照明',dataFormat='svg',assetId=asset,md5ext=asset+'.svg',
                            bitmapResolution=1,rotationCenterX=240,rotationCenterY=180)])
monitors = [dict(id=k,mode='default',opcode='data_variable',params={'VARIABLE':k},
                 spriteName=None,value=0,width=0,height=0,x=12,y=55+i*38,visible=True,
                 sliderMin=0,sliderMax=100,isDiscrete=True) for i,k in enumerate(variables)]
for i,(key,(title,values)) in enumerate(lists.items()):
    monitors.append(dict(id=key,mode='list',opcode='data_listcontents',params={'LIST':title},
                         spriteName=None,value=values,width=128,height=234,x=204+i*135,y=48,visible=True))
project = dict(targets=[stage],monitors=monitors,extensions=[],
               meta=dict(semver='3.0.0',vm='0.2.0',agent='TurboWarp Plus Guides'))
with ZipFile(Path(__file__).resolve().parents[1]/'docs/control/lamp.sb3','w') as z:
    z.writestr(ZipInfo('project.json'),json.dumps(project,ensure_ascii=False).encode())
    z.writestr(ZipInfo(asset+'.svg'),svg)
