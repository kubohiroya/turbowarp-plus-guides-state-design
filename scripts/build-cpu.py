"""Build the editable, extension-free four-instruction classroom model."""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo

blocks = {}
variables = {name:[name,0] for name in ['PC','R','C','命令','入力1','入力2']}
memory = {'LIST':['メモリ','mem']}


def add(opcode, fields=None, **args):
    key = str(len(blocks)+1)
    inputs = {}
    blocks[key] = dict(opcode=opcode, next=None, parent=None, inputs=inputs,
                       fields=fields or {}, shadow=False, topLevel=False)
    for name,value in args.items():
        if isinstance(value,tuple):
            child, = value
            blocks[child]['parent'] = key
            if name in ('CONDITION','SUBSTACK'):
                inputs[name] = [2,child]
            else:
                inputs[name] = [3,child,[10,'']]
        elif value in variables:
            inputs[name] = [3,[12,value,value],[10,'']]
        else:
            inputs[name] = [1,[4 if isinstance(value,int) else 10,str(value)]]
    return (key,)


def chain(*nodes):
    for (prev,), (nxt,) in zip(nodes,nodes[1:]):
        blocks[prev]['next'] = nxt
        blocks[nxt]['parent'] = prev
    return nodes[0]


def script(x,y,*nodes):
    blocks[chain(*nodes)[0]].update(x=x,y=y,topLevel=True)


def put(name,value):
    return add('data_setvariableto',{'VARIABLE':[name,name]},VALUE=value)


def read(i):
    return add('data_itemoflist',memory,INDEX=i)


def when(pc,*nodes):
    return add('control_if',CONDITION=add('operator_equals',OPERAND1='PC',OPERAND2=pc),
               SUBSTACK=chain(*nodes,put('PC',pc+1)))


def mod16(value):
    return add('operator_mod',NUM1=value,NUM2=16)


script(40,30,add('event_whenflagclicked'),put('入力1',9),put('入力2',8),
       add('data_deletealloflist',memory),
       *[add('data_addtolist',memory,ITEM=item) for item in [mod16('入力1'),mod16('入力2'),0]],
       put('PC',1),put('R',0),put('C',0),put('命令','READY'))
# Reverse order prevents the new PC from executing a second instruction on this key event.
script(470,30,add('event_whenkeypressed',{'KEY_OPTION':['space',None]}),
       when(4,put('命令','HALT')),
       when(3,put('命令','STORE 3'),add('data_replaceitemoflist',memory,INDEX=3,ITEM='R')),
       when(2,put('命令','ADD 2'),put('R',add('operator_add',NUM1='R',NUM2=read(2))),
            put('C',add('operator_mathop',{'OPERATOR':['floor',None]},
                        NUM=add('operator_divide',NUM1='R',NUM2=16))),put('R',mod16('R'))),
       when(1,put('命令','LOAD 1'),put('R',read(1))))
svg = """<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360">
<rect width="480" height="360" fill="#163045"/>
<g font-family="sans-serif" fill="white">
<text x="18" y="34" font-size="20">4ビットの計算機</text>
<text x="18" y="63" font-size="15">緑の旗で初期化。スペースで1命令ずつ進む。</text>
<text x="18" y="250" font-size="16">1 LOAD 1　 2 ADD 2　 3 STORE 3　 4 HALT</text>
<text x="18" y="290" font-size="14">PC は次の命令番号、R は計算結果、C は桁上がり。</text>
<text x="18" y="319" font-size="14">PC が 5 になったら終了。もう一度試すには緑の旗。</text>
</g></svg>""".encode()
asset = hashlib.md5(svg,usedforsecurity=False).hexdigest()
stage = dict(isStage=True,name='Stage',variables=variables,lists={'mem':['メモリ',[]]},
             broadcasts={},blocks=blocks,comments={},currentCostume=0,sounds=[],volume=100,
             layerOrder=0,tempo=60,videoTransparency=50,videoState='off',textToSpeechLanguage=None,
             costumes=[dict(name='CPU',dataFormat='svg',assetId=asset,md5ext=asset+'.svg',
                            bitmapResolution=1,rotationCenterX=240,rotationCenterY=180)])
monitors = [dict(id=k,mode='default',opcode='data_variable',params={'VARIABLE':k},spriteName=None,
                 value=0,width=0,height=0,x=20,y=82+i*35,visible=True,sliderMin=0,sliderMax=15,isDiscrete=True)
            for i,k in enumerate(['PC','R','C','命令'])]
monitors.append(dict(id='mem',mode='list',opcode='data_listcontents',params={'LIST':'メモリ'},
                     spriteName=None,value=[],width=160,height=141,x=290,y=80,visible=True))
project = dict(targets=[stage],monitors=monitors,extensions=[],
               meta=dict(semver='3.0.0',vm='0.2.0',agent='TurboWarp Plus Guides'))
with ZipFile(Path(__file__).resolve().parents[1]/'docs/digital/cpu.sb3','w') as z:
    z.writestr(ZipInfo('project.json'),json.dumps(project,ensure_ascii=False).encode())
    z.writestr(ZipInfo(asset+'.svg'),svg)
