# Police -> contours pour le relief 3D (format « typeface » de three). usage : police.py police.ttf|woff2 sortie.json
import json,sys
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
f=TTFont(sys.argv[1]);gs=f.getGlyphSet();cm=f.getBestCmap();G={}
class P(BasePen):
  def __init__(s): super().__init__(gs);s.o=[]
  def _moveTo(s,p): s.o+=['m',*map(round,p)]
  def _lineTo(s,p): s.o+=['l',*map(round,p)]
  def _qCurveToOne(s,c,p): s.o+=['q',*map(round,p),*map(round,c)]
  def _curveToOne(s,a,b,p): s.o+=['b',*map(round,p),*map(round,a),*map(round,b)]
  def _closePath(s): s.o+=['z']
for c,n in cm.items():
  if c>0x17f: continue
  p=P();gs[n].draw(p);G[chr(c)]={'ha':gs[n].width,'x_min':0,'x_max':gs[n].width,'o':' '.join(map(str,p.o))}
u=f['head'].unitsPerEm
json.dump({'glyphs':G,'familyName':'bloc','ascender':f['hhea'].ascent,'descender':f['hhea'].descent,'underlinePosition':0,'underlineThickness':50,'boundingBox':{'yMin':0,'yMax':u,'xMin':0,'xMax':u},'resolution':u},open(sys.argv[2],'w'))
