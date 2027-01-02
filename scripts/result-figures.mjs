const S=['得点','取得記録'],a=n=>Array.from({length:n},()=>[['key','a'],['wait',120]]).flat(),r=[['key','r'],['wait',120]];
export const settings={columns:1};
export const results={
 'state-design-model':{'practice-2':{expect:{"得点":1,"寿命":2,"取得記録":["取得:1"]},caption:'Aを1回実行した後：得点は1、記録は1件、寿命は2のまま',alt:'得点は1、寿命は2、取得記録は「取得:1」の1件。',show:['得点','寿命','取得記録'],do:[...r,...a(1),['snap','Aを1回']]}},
 'state-design-lists':{'practice-1':{expect:{"得点":2,"取得記録":["取得:1","取得:2"]},caption:'Aを2回実行した後：現在の値と、順に残る記録',alt:'得点は2、取得記録は1番目が「取得:1」、2番目が「取得:2」。',show:S,do:[...r,...a(2),['snap','Aを2回']]}},
 'state-design-owners':{'practice-2':{expect:{"得点":3,"取得記録":["取得:1","取得:2","取得:3"]},caption:'Rの後にAを3回：得点3、記録3件',alt:'得点は3、取得記録は「取得:1」「取得:2」「取得:3」の3件。',show:S,do:[...r,...a(3),['snap','Rの後にAを3回']]}},
 'state-design-reset':{'practice-2':{expect:{"得点":1,"取得記録":["取得:1"]},caption:'初期化の後は、1点・1件から始まる',alt:'Rの前は得点2、記録2件。Rの後にAを1回実行すると、得点1、記録1件。',show:S,do:[...r,...a(2),['snap','Rの前'],...r,...a(1),['snap','Rの後にAを1回']]}},
 'state-design-clones':{'practice-2':{expect:{"寿命":4},caption:'約2秒で左が消え、右はまだ残っている',alt:'Gの約1秒後は左右に星が一つずつ。約3秒後は右の星だけが残っている。親の寿命は4。',show:['寿命'],stage:true,do:[['key','g'],['wait',1000],['snap','約1秒後'],['wait',1900],['snap','約3秒後']]}},
};
