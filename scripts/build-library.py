"""Generate project and reference answers from the classroom CSVs. Run under Python 3."""
import csv
import sqlite3
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo

blocks = {}

root = Path(__file__).resolve().parents[1]/'docs/library'

def read(name):
    with (root/(name+'.csv')).open(encoding='utf8') as f:
        return list(csv.DictReader(f))

books, loans = read('books'), read('loans')
ids = [b['book'] for b in books]
keys = [l['book'].strip().upper() for l in loans]
days = [int(l['days']) if l['days'] else None for l in loans]
db = sqlite3.connect(':memory:')
schema, query = (root/'library.sql').read_text().split('-- query')
db.executescript(schema)
assert db.execute('SELECT * FROM books ORDER BY book').fetchall() == [
    (b['book'],b['title'],int(b['pages'])) for b in books]
assert db.execute('SELECT * FROM loans ORDER BY loan').fetchall() == [
    (l['loan'],k,d) for l,k,d in zip(loans,keys,days)]
answers=[db.execute(query.replace("'B2'",repr(k))).fetchone() for k in ids]
assert answers == [('B1','星の庭',3,3,35),('B2','森の地図',3,2,7),
                   ('B3','海の手紙',2,2,9),('B4','夜の鉄道',2,2,13)]
(root/'answers.json').write_text(json.dumps(answers,ensure_ascii=False,indent=2)+'\n')
variables = {k:[k,0] for k in ['蔵書行','検索ID','書名','貸出行','件数','既知','合計日数']}
lists = {'books':['蔵書ID',ids], 'titles':['書名一覧',[b['title'] for b in books]],
         'keys':['貸出の蔵書ID',keys], 'days':['日数',['?' if d is None else d for d in days]]}
def block(op,fields=None,**args):
    key = 'b'+str(len(blocks))
    slots = {}
    blocks[key] = dict(opcode=op,inputs=slots,fields=fields or {},parent=None,next=None,shadow=False,topLevel=False)
    for name,v in args.items():
        if isinstance(v,tuple):
            child, = v
            blocks[child]['parent'] = key
            slots[name] = [2,child] if name.startswith('SUBSTACK') or name in ('CONDITION','OPERAND') else [3,child,[10,'']]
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


def field(k):
    return {'LIST':[lists[k][0],k]}

def item(k,i):
    return block('data_itemoflist',field(k),INDEX=i)

def inc(k,v=1):
    return block('data_changevariableby',{'VARIABLE':[k,k]},VALUE=v)

script(20,block('event_whenflagclicked'),put('蔵書行',0),
       *[put(k,0) for k in list(variables)[1:]])
script(340,block('event_whenkeypressed',{'KEY_OPTION':['space',None]}),
       inc('蔵書行'),block('control_if',CONDITION=compare('gt','蔵書行',block('data_lengthoflist',field('books'))),
                    SUBSTACK=put('蔵書行',1)),
       put('検索ID',item('books','蔵書行')),put('書名',item('titles','蔵書行')),
       put('貸出行',0),put('件数',0),put('既知',0),put('合計日数',0),
       block('control_repeat',TIMES=block('data_lengthoflist',field('keys')),SUBSTACK=chain(
          inc('貸出行'),
          block('control_if',CONDITION=compare('equals',item('keys','貸出行'),'検索ID'),
                SUBSTACK=chain(inc('件数'),block('control_if',
                  CONDITION=block('operator_not',OPERAND=compare('equals',item('days','貸出行'),'?')),
                  SUBSTACK=chain(inc('既知'),inc('合計日数',item('days','貸出行')))))))))
svg = """<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360">
<rect width="480" height="360" fill="#16344a"/>
<g fill="#fff" font-family="sans-serif">
<text x="16" y="32" font-size="19">図書室　蔵書ごとの貸出を調べよう</text>
<text x="16" y="306" font-size="14">緑の旗で初期化。スペースで次の本を集計。</text>
<text x="16" y="335" font-size="14">? は日数不明。既知は日数が分かる件数。</text>
</g></svg>""".encode()
asset = hashlib.md5(svg,usedforsecurity=False).hexdigest()
stage = dict(isStage=True,name='Stage',variables=variables,lists=lists,broadcasts={},blocks=blocks,
             comments={},currentCostume=0,sounds=[],volume=100,layerOrder=0,tempo=60,
             videoTransparency=50,videoState='off',textToSpeechLanguage=None,
             costumes=[dict(name='図書室',dataFormat='svg',assetId=asset,md5ext=asset+'.svg',
                            bitmapResolution=1,rotationCenterX=240,rotationCenterY=180)])
monitors = [dict(id=k,mode='default',opcode='data_variable',params={'VARIABLE':k},
                 spriteName=None,value=0,width=0,height=0,x=12,y=48+i*34,visible=True,
                 sliderMin=0,sliderMax=100,isDiscrete=True) for i,k in enumerate(variables)]
for i,(key,(title,values)) in enumerate(list(lists.items())[2:]):
    monitors.append(dict(id=key,mode='list',opcode='data_listcontents',params={'LIST':title},
                         spriteName=None,value=values,width=128,height=234,x=204+i*135,y=48,visible=True))
project = dict(targets=[stage],monitors=monitors,extensions=[],
               meta=dict(semver='3.0.0',vm='0.2.0',agent='TurboWarp Plus Guides'))
with ZipFile(Path(__file__).resolve().parents[1]/'docs/library/library.sb3','w') as z:
    z.writestr(ZipInfo('project.json'),json.dumps(project,ensure_ascii=False).encode())
    z.writestr(ZipInfo(asset+'.svg'),svg)
