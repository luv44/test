import json,pathlib
h=pathlib.Path(__file__).parent.parent
t=(h/'tools/template.html').read_text()
t=t.replace('/*QS*/[]/*END*/',json.dumps(json.load(open(h/'diagnostic/questions.json')),ensure_ascii=False))
t=t.replace('/*SYL*/{}/*END*/',json.dumps(json.load(open(h/'syllabus/syllabus.json')),ensure_ascii=False))
(h/'dashboard/index.html').write_text(t);print('built')
