import json,collections,re
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap
rows=json.load(open('../run9/rows.json'))
INK='#191919'; INK2='#666666'; GRID='#e6e6e6'; MEM='#257de0'; SRCH='#f47230'
plt.rcParams.update({'font.family':'DejaVu Sans','font.size':10,'axes.edgecolor':GRID,'axes.labelcolor':INK2,
 'xtick.color':INK2,'ytick.color':INK2,'axes.spines.top':False,'axes.spines.right':False,'axes.titlesize':11,'axes.titleweight':'bold','axes.titlecolor':INK})
ok=[r for r in rows if r['status']=='ok']; ub=[r for r in ok if not r['branded']]
def frac(s): s=list(s); return sum(r['aden_cited'] is True for r in s),len(s)

# 1. by question type x condition
cats=[('discovery','Agency questions (D1–D6)'),('information','Information questions (I1–I3)'),(None,'All non-branded')]
fig,ax=plt.subplots(figsize=(7,3.2)); w=0.36
for i,(c,lab) in enumerate(cats):
  for j,(cond,col) in enumerate([('memory',MEM),('search',SRCH)]):
    s=[r for r in ub if r['condition']==cond and (c is None or r['category']==c)]
    k,n=frac(s); v=100*k/n if n else 0; x=i+(j-0.5)*w
    ax.bar(x,max(v,0.6),w-0.04,color=col,label=('From memory' if cond=='memory' else 'With web search') if i==0 else None)
    ax.text(x,v+3,f'{v:.0f}%\n({k}/{n})',ha='center',va='bottom',fontsize=8.5,color=INK)
ax.set_xticks(range(3)); ax.set_xticklabels([l for _,l in cats]); ax.set_ylim(0,118); ax.set_ylabel('ADEN cited (% of answers)')
ax.yaxis.grid(True,color=GRID); ax.set_axisbelow(True); ax.legend(frameon=False,loc='upper right')
ax.set_title('ADEN is invisible from memory, cited once models search',loc='left')
fig.tight_layout(); fig.savefig('img/c1_condition.png',dpi=200); plt.close()

# 2. per question heatmap
qs=['D1','D2','D3','D4','D5','D6','I1','I2','I3']
labels={'D1':'D1 Francophone agency','D2':'D2 Buy an apartment','D3':'D3 Rent, no German','D4':'D4 Property management','D5':'D5 Sell from Paris','D6':'D6 List of 5 agencies','I1':'I1 Investing steps','I2':'I2 Buying process','I3':'I3 Best districts'}
cmap=LinearSegmentedColormap.from_list('b',['#ffffff','#cce3fd','#84b9f3','#257de0','#0f4a96'])
fig,ax=plt.subplots(figsize=(6.4,4.2))
import numpy as np
M=np.full((len(qs),3),np.nan); T=[['']*3 for _ in qs]
for i,q in enumerate(qs):
  for j,cond in enumerate(['memory','search']):
    k,n=frac(r for r in ub if r['question_id']==q and r['condition']==cond)
    if n: M[i,j]=k/n; T[i][j]=f'{k}/{n}'
  site=any('aden-immo' in r['search_domains'] for r in rows if r['question_id']==q and r['condition']=='search')
  M[i,2]=1 if site else 0; T[i][2]='yes' if site else 'no'
ax.imshow(M,cmap=cmap,vmin=0,vmax=1,aspect='auto')
for i in range(len(qs)):
  for j in range(3):
    v=M[i,j]; ax.text(j,i,T[i][j],ha='center',va='center',fontsize=9,color='#ffffff' if (v==v and v>0.6) else INK)
ax.set_xticks(range(3)); ax.set_xticklabels(['From memory','With web search','aden-immo.com\nin Brave top 5'])
ax.set_yticks(range(len(qs))); ax.set_yticklabels([labels[q] for q in qs]); ax.tick_params(length=0)
for s in ax.spines.values(): s.set_visible(False)
ax.set_xticks(np.arange(-.5,3),minor=True); ax.set_yticks(np.arange(-.5,len(qs)),minor=True); ax.grid(which='minor',color='#ffffff',linewidth=2); ax.tick_params(which='minor',length=0)
ax.set_title('ADEN cited, per question (cited / answered)',loc='left',x=-0.45)
fig.tight_layout(); fig.savefig('img/c2_questions.png',dpi=200); plt.close()

# 3. per model
models=[('mistralai/mistral-large-4-1t-a52b','Mistral Large 4 (FR)'),('nvidia/nemotron-3.5-super-vl-120b-a12b','Nemotron 3.5 Super (US)'),('z-ai/glm-5.3-flash','GLM-5.3 Flash (CN)')]
fig,ax=plt.subplots(figsize=(7,2.9))
for i,(m,lab) in enumerate(models):
  for j,(cond,col) in enumerate([('memory',MEM),('search',SRCH)]):
    k,n=frac(r for r in ub if r['model']==m and r['condition']==cond); v=100*k/n if n else 0; x=i+(j-0.5)*w
    ax.bar(x,max(v,0.6),w-0.04,color=col,label=('From memory' if cond=='memory' else 'With web search') if i==0 else None)
    ax.text(x,v+3,f'{v:.0f}% ({k}/{n})',ha='center',va='bottom',fontsize=8.5,color=INK)
ax.set_xticks(range(3)); ax.set_xticklabels([l for _,l in models]); ax.set_ylim(0,100); ax.set_ylabel('ADEN cited (%)')
ax.yaxis.grid(True,color=GRID); ax.set_axisbelow(True); ax.legend(frameon=False,loc='upper left')
ax.set_title('Same pattern in all three model families',loc='left')
fig.tight_layout(); fig.savefig('img/c3_models.png',dpi=200); plt.close()

# 4. share of voice
def norm(a):
  a=a.strip(); l=a.lower()
  for key,name in [('engel','Engel & Völkers'),('poll','Von Poll Immobilien'),('ziegert','Ziegert Immobilien'),('sotheby','Sotheby\'s Int. Realty'),('black label','Black Label'),('mcmakler','McMakler'),('aden','ADEN Immobilien'),('appartement-berlin','Appartement-Berlin.fr'),('schaale','Martina Schaale (Hausverwaltung)'),('expat','Expat\' Immo')]:
    if key in l: return name
  return a
fig,axs=plt.subplots(1,2,figsize=(7.6,3.6))
for ax,cond,col,title in [(axs[0],'memory',MEM,'From memory'),(axs[1],'search',SRCH,'With web search')]:
  c=collections.Counter()
  for r in ub:
    if r['condition']==cond and r['category']=='discovery' and r['extract_status']=='ok':
      for a in set(norm(x) for x in r['agencies'].split(' | ') if x): c[a]+=1
  top=c.most_common(7)[::-1]
  cols=[('#0f4a96' if n=='ADEN Immobilien' else col) for n,_ in top]
  ax.barh([n for n,_ in top],[v for _,v in top],color=cols,height=0.62)
  for y,(n,v) in enumerate(top): ax.text(v+0.15,y,str(v),va='center',fontsize=8.5,color=INK)
  ax.set_title(title,loc='left'); ax.xaxis.set_visible(False); ax.spines['bottom'].set_visible(False); ax.tick_params(axis='y',length=0,labelsize=8.5)
fig.suptitle('Agencies named in answers to agency questions (number of answers)',x=0.02,ha='left',fontweight='bold',fontsize=11,color=INK)
fig.tight_layout(); fig.savefig('img/c4_competitors.png',dpi=200); plt.close()
print('ok')
