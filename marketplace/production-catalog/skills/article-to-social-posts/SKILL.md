---
name: article-to-social-posts
description: "[Mandarin/Traditional Chinese] 將既有文章或已核准內容改寫成 Facebook、Threads、Instagram 繁中版及 X、LinkedIn 英文版，Facebook 本文與連結留言分開，交付前分別使用 speak-human-tw 與 speak-human-en 潤稿。適用「改成社群版」「整理社群發文」等內容再製需求"
---

# 文章轉多平台社群貼文

以使用者提供或目前對話已確認的文章為原稿，交付可直接貼上的各平台版本。使用者指定平台、語言或格式時，以當次要求為準

## 來源與範圍

- 優先沿用對話中的完整核准稿；提供檔案時讀取該檔，只有網址時實際讀取文章內容
- 先保留原稿的核心問題、作者立場、具體案例、工具用途、來源及行動呼籲，再依平台刪減與重排
- 不新增作者經歷、成效數字、功能承諾或官方說法。改寫不把推論升級成事實
- 保留品牌、產品、Skill 名稱與術語大小寫，例如 Safe Zone、ThinkWithBlack、GitHub、LinkedIn
- 沿用已確認的文章、官方來源與 GitHub 連結，不編造網址。若缺少連結，先交付可完成的本文並指出缺少項目，不填假連結
- 原稿若介紹套件中的一個 Skill，保留它與整套工具的關係，不改寫成獨立產品

## 平台交付規則

使用者只說「社群版」時，預設一次交付 Facebook、Threads、Instagram、X、LinkedIn 五個平台，不只給單一泛用貼文。使用者明確限定平台時，依指定範圍交付

### Facebook：繁體中文，本文與連結分開

交付兩個可分別複製的區塊：

1. **Facebook｜本文**：從原稿的實際情境切入，交代問題、讀者需要知道的觀念或做法，再接上工具或文章的價值與行動呼籲
2. **Facebook｜留言連結**：集中列出完整文章、工具或 GitHub、必要官方來源，每個網址附簡短用途

本文不放裸網址或 Markdown 超連結；需要導流時寫「完整文章與工具連結放留言」。這是使用者的版型偏好，不宣稱分開放連結能提高觸及

用台灣口吻與連貫段落，不把每一句拆行。保留原作者合理的情緒與實務要求，避免用制式宣傳語取代個人觀點

### Threads：繁體中文

- 從原稿的一個具體問題或實務觀察切入，用自然對話口吻推進，不直接複製 Facebook 長文
- 先完成可獨立閱讀的主貼文；需要補充例子、方法或來源時，再交付清楚編號的後續串文
- 連結放在合適的主文或最後一則，區分每則可直接貼上的文字，不把編輯備註混入串文
- 檢查每則篇幅，需精確平台限制時查當下官方說明，不假設帳號具備額外長文功能

### Instagram：繁體中文

- 預設交付貼文說明文字，以首段點出問題或讀者會看到的重點，再補充做法與 CTA
- 若已有配圖，文字須與圖片內容及順序一致，不提不存在的圖片、輪播頁或操作示範
- 需要輪播文案時，另列每頁文字與順序，與貼文說明文字分開；不把文字規劃宣稱為已完成圖片
- 不預設貼文內網址可點擊，也不在尚未確認個人檔案連結時寫「點個人檔案連結」。沿用已確認的導流位置；沒有時使用可搜尋的文章、品牌或工具名稱，不虛構留言自動私訊功能

### X：英文

- 直接交付自然英文，保留原意，不逐句硬翻中文
- 選出一個明確切入點。能單篇說清楚就用單篇，需要例子、流程與 CTA 才拆成編號串文
- 串文每則可獨立理解，依序推進，不把同一段話換句話重複
- 預設採一般短貼文篇幅，不假設帳號有長文權限。含編號與網址的每則都要檢查長度；若需精確字元上限或網址計數規則，查當下官方說明，不以字數目測宣稱通過
- 連結可放最後一則，並保持 CTA 簡潔

### LinkedIn：英文

- 以專業讀者的實際工作問題切入，說清楚案例、工作流程與能帶回團隊使用的做法
- 比 X 保留更多背景與操作細節，不直接貼上 X 串文，也不只把 Facebook 全文逐句翻譯
- 用自然段落，必要時以短清單呈現流程；結尾放文章、工具及相關來源連結
- LinkedIn 編輯器內換行使用 Shift+Enter；段落之間連按兩次 Shift+Enter，保留一個空行，避免段落連在一起
- 儲存後讀回公開貼文並檢查畫面，確認段落空行確實保留，不能只確認文字存在
- 若導向的文章或教材是繁體中文，簡短註明，讓英文讀者知道內容語言

## 必要潤稿流程

先完成各平台初稿，再依語言載入並實際執行對應 Skill，最後核對原稿與平台格式後交付：

- Facebook、Threads、Instagram：使用 speak-human-tw 技能（本目錄中的 `speak-human-tw` skill，與 METHOD.md 內容相同），校準台灣用語、作者口吻、段落銜接與節奏
- X、LinkedIn：使用 speak-human-en 技能（本目錄中的 `speak-human-en` skill，與 METHOD.md 內容相同），以自然英文重整句子與論述，保留作者立場、事實與證據強度

潤稿是必要步驟，不以「自行檢查語感」取代，不只在文件中提及 Skill 名稱。遵循各 Skill 根層指示，依當次改寫分支讀取所需參考文件，不複製整份潤稿規則到本文件

若指定 Skill 無法取得，指出缺少的名稱與位置，保留已完成初稿，不將未潤稿版本標示為完成版

潤稿後重新檢查 Facebook 本文與連結分離、五平台語言、串文篇幅與 CTA，避免潤稿改回不符合平台的格式。交付成品，不附例行潤稿報告

## 文字與配圖

- 段落結尾不自動加中文句號，同一段內需要分句時正常使用。英文維持自然英文標點
- Hashtag 只選與內容直接相關的少量標籤，不用堆疊標籤補篇幅
- 原稿已有核准配圖且使用者需要配圖安排時，依內容建議順序；不因為改寫貼文就自行新增圖片或沿用已被取消的配圖
- 不把「皮卡」、處理說明、審核筆記或內部檔案路徑混進可直接發布的貼文本文

## 完成前核對

- 指定平台是否齊全；未指定時是否包含 Facebook、Threads、Instagram、X、LinkedIn
- Facebook 本文是否完全沒有連結，留言連結是否另列
- Facebook、Threads、Instagram 是否為繁中；X、LinkedIn 是否為英文，且各自針對平台重寫
- 繁中與英文版本是否分別完成 speak-human-tw 與 speak-human-en 潤稿及保真回讀
- Instagram 的配圖描述與導流位置是否符合實際素材及已確認設定
- 原稿的品牌名稱、術語大小寫、數字、功能、案例與來源是否保真
- CTA 是否指向正確的文章與整套工具，網址是否原樣保留
- X、Threads 是否過長或需要拆串；各版本是否出現重複敘述與翻譯腔

直接交付完成版，不預設先交計畫或詢問平台偏好

## 改寫與發布

「改成社群版」「寫成貼文」交付文案，不自動到帳號發布。使用者明確要求實際發布時，沿用已授權的平台與帳號，不重問已有資訊；缺少實際發布目的地時才補問

發布 Facebook 時，先發本文，再把連結放到該貼文留言。發布後分別讀回本文與連結留言；其他平台也讀回公開成品與貼文網址，確認文字、語言及連結正確，才回報已發布

## check-context.py (inlined — save as check-context.py to run)

Save the fenced block below as `check-context.py` and the `context-contract.json` block further below as `context-contract.json`, then run `python3 check-context.py --contract context-contract.json --method SKILL.md --snapshot context-snapshot.json`, where the snapshot is a JSON file with `input`, `context`, and optionally `task` (see the contract's stages). Version check to know before you run it: the checker refuses a `--method` file whose SHA-256 differs from `method_sha256` in the contract. That hash is the SHA-256 of the upstream-original SKILL.md, and this staged file differs from it — these two blocks were appended — so pointing `--method` at this staged file raises `CONTEXT_SKILL_VERSION_MISMATCH`. To run the check as upstream designed it, reconstruct the upstream-original method file (this file minus the two inlined sections below, with the original `packs/article-to-social-posts.md` line restored for mk methods; the original line is recorded in the staging manifest) and confirm its SHA-256 equals the contract's `method_sha256` first.

```python
#!/usr/bin/env python3
"""Check a source-bound Skill contract against brand and task snapshots."""
import argparse, hashlib, json, re, math
from urllib.parse import urlparse
from decimal import Decimal
from pathlib import Path
from datetime import datetime, timezone

def json_stringify(value):
    if value is None or isinstance(value,(str,bool)):return json.dumps(value,ensure_ascii=False,separators=(',',':'))
    if isinstance(value,(int,float)):
        if not math.isfinite(value):raise ValueError('CONTEXT_NUMBER_NOT_FINITE')
        if value==0:return '0'
        if 1e-6<=abs(value)<1e21:
            return str(int(value))if int(value)==value else format(Decimal(repr(value)),'f')
        mantissa,exponent=format(float(value),'.16e').split('e')if isinstance(value,int)else repr(value).lower().split('e')
        mantissa=mantissa.rstrip('0').rstrip('.')if '.'in mantissa else mantissa
        return mantissa+'e'+('+'if int(exponent)>=0 else '-')+str(abs(int(exponent)))
    if isinstance(value,list):return '['+','.join(json_stringify(v)for v in value)+']'
    return '{'+','.join(json.dumps(k,ensure_ascii=False)+':'+json_stringify(v)for k,v in value.items())+'}'

def digest(value):
    raw=value if isinstance(value,str) else json_stringify(value)
    return hashlib.sha256(raw.encode()).hexdigest()

def reviewed_evidence_digest(e):
    def stable(v):
        if isinstance(v,list):return [stable(x)for x in v]
        if isinstance(v,dict):return {k:stable(v[k])for k in sorted(v)}
        return v
    return digest(stable(e))

def check(contract, request, context, task=None, now=None):
    now=now or datetime.now(timezone.utc).isoformat().replace('+00:00','Z')
    stage=contract['stages'][request['stage']]
    scope={**(task or {}).get('scope',{}),**request.get('scope',{})}
    if request.get('brand_key'):scope['brand_key']=request['brand_key']
    if task and (task['skill_id']!=contract['skill_id'] or task['stage']!=request['stage'] or any(scope.get(k)!=v for k,v in task['scope'].items())):raise ValueError('TASK_SCOPE_MISMATCH')
    sources={e['id']:e for e in context.get('evidence',[])+(task or {}).get('evidence',[])}
    for e in sources.values():
        m=e.get('social')
        if m:
            kinds={'profile':'profile','post':'text','video_description':'metadata_only','transcript':'transcript','audiovisual_analysis':'audiovisual','comment':'text'}
            if m.get('content_kind')not in kinds or m.get('coverage')!=kinds[m['content_kind']]:raise ValueError('CONTEXT_EVIDENCE_SCHEMA_INVALID')
            if m.get('platform')not in ['facebook','instagram','threads','x','linkedin','youtube']or not all(isinstance(m.get(k),str)and m[k].strip()for k in ['source_id','collection_id','platform_content_id'])or type(m.get('source_revision'))is not int or m['source_revision']<1:raise ValueError('CONTEXT_EVIDENCE_SCHEMA_INVALID')
            if m['content_kind']in ['transcript','audiovisual_analysis']:
                start,end=m.get('start_seconds'),m.get('end_seconds')
                if any(type(v)not in [int,float]or not math.isfinite(v)for v in [start,end])or start<0 or end<=start:raise ValueError('CONTEXT_EVIDENCE_SCHEMA_INVALID')
            if m['content_kind']=='transcript'and(not isinstance(m.get('language'),str)or not m['language'].strip()or m.get('transcript_origin')not in ['manual','automatic','translated']):raise ValueError('CONTEXT_EVIDENCE_SCHEMA_INVALID')
            if m['content_kind']=='audiovisual_analysis':
                a=m.get('analysis',{})
                if not all(isinstance(a.get(k),str)and a[k].strip()for k in ['reader','receipt'])or not isinstance(a.get('modes'),list)or not 1<=len(a['modes'])<=2 or any(v not in ['audio','visual']for v in a['modes']):raise ValueError('CONTEXT_EVIDENCE_SCHEMA_INVALID')
        if digest(e['excerpt'])!=e['content_sha256']:raise ValueError('CONTEXT_EVIDENCE_HASH_MISMATCH')
        if e['source_type']=='website'and re.fullmatch(r'(?:(?:www|m)\.)?(?:facebook\.com|fb\.com|instagram\.com|threads\.(?:com|net)|x\.com|twitter\.com|linkedin\.com|youtube\.com)',urlparse(e['source']).hostname or '')and not e.get('social'):raise ValueError('CONTEXT_SOCIAL_METADATA_REQUIRED')
        if e['source'].split(':')[0].lower() in ['model','assistant','generated','hypothesis']:raise ValueError('CONTEXT_SOURCE_NOT_ORIGINAL')
    for d in context.get('data',[])+(task or {}).get('data',[]):
        linked=[sources.get(e) for e in d['evidence_ids']]
        if not linked or any(e is None for e in linked):raise ValueError('CONTEXT_EVIDENCE_MISSING')
        if any(any(d['scope'].get(k)!=v for k,v in e['scope'].items())for e in linked):raise ValueError('CONTEXT_EVIDENCE_SCOPE_MISMATCH')
        if d['state']=='data_supported' and not any(e['source_type']=='report'for e in linked):raise ValueError('CONTEXT_REPORT_EVIDENCE_REQUIRED')
        conf=d.get('confirmation',{})
        if d['state']=='user_confirmed' and not any(e['source_type'] in ['conversation','approved_document'] and e['source']==conf.get('source') and conf.get('excerpt') and conf['excerpt'] in e['excerpt'] for e in linked):raise ValueError('CONTEXT_CONFIRMATION_EVIDENCE_REQUIRED')
    for item in [context]+([task]if task else []):
        for d in item.get('data',[]):
            ds=d['scope'];v=d['value']
            if ds.get('period_start')and ds.get('period_end')and ds['period_start']>ds['period_end']:raise ValueError('CONTEXT_PERIOD_INVALID')
            if v['type']=='number'and(not math.isfinite(v['number'])or(re.fullmatch('[A-Z]{3}',v['unit'])and v['unit']!=ds.get('currency'))):raise ValueError('CONTEXT_NUMBER_INVALID')
            if d['field']in ['offer.price','rule.target_cpa','task.spend','task.net_revenue','task.non_ad_cost','task.unaccounted_fixed_cost','task.variable_cost','task.fixed_cost']and(v['type']!='number'or not ds.get('currency')or v['unit']!=ds['currency']):raise ValueError('CONTEXT_AMOUNT_INVALID')
    used={}
    def valid_confirmation(e,key):
        return isinstance(e,dict)and e.get('source_type')in ['conversation','approved_document']and not e.get('social')and not re.match(r'^(model|assistant|generated|hypothesis):',e.get('source',''),re.I)and bool(key)and e.get('scope',{}).get('brand_key')==key and bool(e.get('excerpt'))and digest(e['excerpt'])==e.get('content_sha256')
    def social_usable(e):
        m=e.get('social')
        if not m:return True
        a=next((a for a in context.get('source_accounts',[])if a['id']==m['source_id']),None)
        r=next((r for r in context.get('source_reviews',[])if r['id']==m.get('review_id')and r['status']=='approved'),None)
        if not a or a['status']!='confirmed' or a['revision']!=m['source_revision']or not valid_confirmation(a.get('confirmation'),e['scope'].get('brand_key'))or not r or not valid_confirmation(r.get('confirmation'),e['scope'].get('brand_key'))or r['source_revisions'].get(a['id'])!=a['revision']:return False
        return a.get('confirmed_identity_sha256')==digest(dict(platform=a['platform'],identity=a.get('platform_id')or a['url']))and r.get('evidence_sha256',{}).get(e['id'])==reviewed_evidence_digest(e)
    def active(d):
        return d.get('status','active')=='active' and all((not x.get('valid_from') or x['valid_from']<=now)and(not x.get('valid_until')or x['valid_until']>=now)for x in [d]+[sources[i]for i in d['evidence_ids']]) and all(social_usable(sources[i])for i in d['evidence_ids'])
    def evaluate(n):
        if n.get('condition'):
            decision=(task or {}).get('decisions',{}).get(n['condition']['id'])
            if not decision:return [dict(field=n['condition']['id'],reason='branch_decision',location='task')]
            if not decision['applies']:return []
        if 'field' in n:
            if n.get('task_property')=='original_question' and (task or {}).get('original_question','').strip():return []
            pool=context.get('data',[]) if n['location']=='context' else (task or {}).get('data',[]) if n['location']=='task' else context.get('data',[])+(task or {}).get('data',[])
            candidates=[d for d in pool if d['field']==n['field'] and(not n.get('kind')or d['kind']==n['kind'])]
            keys=set(n['scope'])|(set(scope)if n['location']=='task'else set())
            scoped=[d for d in candidates if all(k in scope and d['scope'].get(k)==scope[k]for k in keys)and all(k not in d['scope']or d['scope'][k]==v for k,v in scope.items())]
            valid=[d for d in scoped if active(d)and d['state']in n['states']and d['value']['type']in n['value_types']and(n.get('quantity')!='amount'or(d['value']['type']=='number'and d['value']['unit']==d['scope'].get('currency')))and(n.get('quantity')!='ratio'or(d['value']['type']=='number'and not re.fullmatch('[A-Z]{3}',d['value']['unit'])))and(n.get('quantity')!='count'or(d['value']['type']=='number'and d['value']['number']>=0 and int(d['value']['number'])==d['value']['number']and not re.fullmatch('[A-Z]{3}',d['value']['unit'])))and(not n.get('evidence_roles')or any(sources[i].get('source_role')in n['evidence_roles']for i in d['evidence_ids']))]
            coverage=next((r['minimum_coverage']for r in contract.get('social_evidence',{}).get('field_requirements',[])if r['field']==n['field']),None)
            if coverage:valid=[d for d in valid if not any(sources[i].get('social')for i in d['evidence_ids'])or any((sources[i].get('social',{}).get('coverage')in ['transcript','audiovisual']if coverage=='video_body'else sources[i].get('social',{}).get('coverage')==coverage) for i in d['evidence_ids'])]
            def proofs(d):
                return [p for p in context.get('data',[])+(task or {}).get('data',[])if p['field']=='claim.proof'and p['state']in ['source_stated','user_confirmed','data_supported']and all(k in d['scope']and p['scope'].get(k)==d['scope'][k]for k in ['brand_key','product_id','product_version'])and all(k not in p['scope']or p['scope'][k]==v for k,v in d['scope'].items())and active(p)and any(r['relation']=='proof'and r['target_id']==p['id']for r in d.get('relations',[]))]
            if n.get('requires_proof'):valid=[d for d in valid if proofs(d)]
            usable=list({d['entity_id']:d for d in valid}.values())
            def fail(reason):return [dict(field=n['field'],reason=reason,location=n['location'])]
            if len(usable)<n['min_count']or('exact_count'in n and len(usable)!=n['exact_count']):
                reason='conflicting'if any(d.get('status')=='conflicting'for d in scoped)else'stale_or_unread_evidence'if any(not active(d)for d in scoped)else'unconfirmed'if any(d['state']not in n['states']for d in scoped)else'scope_mismatch'if candidates and not scoped else'missing'
                social=any(sources[i].get('social')for d in scoped for i in d['evidence_ids'])
                if social and any(not active(d)for d in scoped):reason='unconfirmed_social_source'
                elif social and coverage:reason='social_coverage_missing'
                return fail(reason)
            if any(d.get('status')=='conflicting'for d in scoped)or(n['field']in ['brand.identity','rule.target_cpa','rule.target_roas','rule.ranking','rule.adjustment','offer.price']and len({digest(d['value'])for d in valid})>1):return fail('conflicting')
            used.update({d['id']:d for d in usable})
            if n.get('requires_proof'):used.update({p['id']:p for d in usable for p in proofs(d)})
            return []
        if 'any'in n:
            results=[]
            for child in n['any']:
                before=used.copy();result=evaluate(child);selected=used.copy();used.clear();used.update(before)
                if not result:used.update(selected);return []
                results+=result
            return [{**r,'reason':'any_of:'+r['reason']}for r in results]
        return [r for child in n.get('all',[])for r in evaluate(child)]
    missing=evaluate(stage['requires'])
    if contract['skill_id']=='MK-135'and request['stage']=='copy'and not missing:
        proofs={d['id']for d in used.values()if d['field']=='claim.proof'}
        for d in list(used.values()):
            if d['field']=='claim.usp'and not any(x['relation']=='proof'and x['target_id']in proofs for x in d.get('relations',[])):missing.append(dict(field=d['id'],reason='missing_proof_link',location='context'))
    if task and 'expected_task_revision'in request and task['revision']!=request['expected_task_revision']:missing.append(dict(field='task.revision',reason='revision_conflict',location='task'))
    data={d['id']:d for d in context.get('data',[])}
    for old in (task or {}).get('used_context',[]):
        if old['id']not in data or digest(data[old['id']])!=old['sha256']:missing.append(dict(field=old['id'],reason='changed_dependency',location='context'))
    if 'expected_context_revision'in request and request['expected_context_revision']!=context['revision']and not(task or {}).get('used_context'):missing.append(dict(field='context.revision',reason='revision_conflict',location='context'))
    reasons=' '.join(r['reason']for r in missing)
    needs_context=any(r['location']!='task'for r in missing)
    status='conflicting_context'if any(r in reasons for r in ['conflicting','revision_conflict','changed_dependency'])else'needs_decision'if any(r in reasons for r in ['unconfirmed','branch_decision'])else'needs_create'if needs_context and not context['revision']else'needs_context'if needs_context else'needs_task_data'if missing else'ready'
    available=[]
    if status not in ['ready','conflicting_context']:
        for name,candidate in contract['stages'].items():
            if name==request['stage'] or not candidate['delivery']:continue
            before=used.copy();problems=evaluate(candidate['requires']);used.clear();used.update(before)
            if not problems:available.append(dict(stage=name,allowed_output=candidate['allowed_output']))
    return dict(skill_id=contract['skill_id'],stage=request['stage'],status=status,available_stages=available,execution_allowed=status=='ready',delivery_allowed=status=='ready'and stage['delivery'],missing=missing,used_context=[dict(id=d['id'],sha256=digest(d))for d in used.values()if d['id']in data])

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--contract',type=Path,required=True);p.add_argument('--snapshot',type=Path,required=True);p.add_argument('--method',type=Path,required=True);p.add_argument('--purpose',choices=['start','delivery'],default='delivery');a=p.parse_args()
    c=json.loads(a.contract.read_text());snapshot=json.loads(a.snapshot.read_text())
    if hashlib.sha256(a.method.read_bytes()).hexdigest()!=c.get('method_sha256',c['source_sha256']):raise ValueError('CONTEXT_SKILL_VERSION_MISMATCH')
    result=check(c,snapshot['input'],snapshot['context'],snapshot.get('task'),snapshot.get('now'))
    print(json.dumps(result,ensure_ascii=False,indent=2));raise SystemExit(0 if result['delivery_allowed'if a.purpose=='delivery'else'execution_allowed']else 1)
```

## context-contract.json (inlined — save as context-contract.json)

```json
{
  "skill_id": "references/lecture-skills/article-to-social-posts/SKILL.md",
  "source_sha256": "843e6ebcdfbbb5386b155cb00c9fc752272ab9dd7b50ceb6ad363062949da6bf",
  "role": "unneeded",
  "stages": {
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.source_copy",
            "label": "\u539f\u7a3f\u3001\u4f86\u6e90\u8207\u6307\u5b9a\u683c\u5f0f",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 12,
            "source_excerpt": "- \u512a\u5148\u6cbf\u7528\u5c0d\u8a71\u4e2d\u7684\u5b8c\u6574\u6838\u51c6\u7a3f\uff1b\u63d0\u4f9b\u6a94\u6848\u6642\u8b80\u53d6\u8a72\u6a94\uff0c\u53ea\u6709\u7db2\u5740\u6642\u5be6\u969b\u8b80\u53d6\u6587\u7ae0\u5167\u5bb9",
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null
          }
        ]
      },
      "delivery": true,
      "allowed_output": "\u4f9d\u539f\u65b9\u6cd5\u5b8c\u6210\u6307\u5b9a\u8a9e\u8a00\u3001\u683c\u5f0f\u8207\u4fdd\u771f\u6838\u5c0d\u7684\u6210\u54c1"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
    "dependents": "\u4f86\u6e90\u8207\u683c\u5f0f\u6539\u8b8a\u6642\u91cd\u65b0\u6838\u5c0d\u6587\u6848"
  },
  "social_evidence": {
    "schema_version": 1,
    "applies_to": "social_evidence_only",
    "account_confirmation_required": true,
    "content_review_required": true,
    "source_revision_required": true,
    "founder_and_brand_separate": true,
    "provider_persona_inference_state": "hypothesis",
    "company_identity_from_social": false,
    "missing_action": "discover_confirm_collect_review_sources",
    "raw_content": "read_selected_evidence_on_demand",
    "workflow": [
      "discover_accounts_and_preview",
      "confirm_account_relationship_and_usage",
      "collect_relevant_original_content",
      "show_extracted_fields_with_sources",
      "confirm_selected_facts_then_writeback"
    ],
    "snapshot_fields": {
      "source_accounts": [
        "id",
        "platform",
        "url",
        "platform_id (optional)",
        "revision",
        "status=confirmed",
        "relationship",
        "usage",
        "confirmation",
        "confirmed_identity_sha256"
      ],
      "source_reviews": [
        "id",
        "status=approved",
        "source_revisions",
        "confirmation",
        "evidence_sha256"
      ],
      "evidence.social": [
        "source_id",
        "collection_id",
        "platform",
        "platform_content_id",
        "content_kind",
        "source_revision",
        "coverage",
        "review_id"
      ]
    },
    "identity_digest": "sha256 of canonical JSON {platform,identity:platform_id or url}",
    "confirmation_evidence": "Original conversation or approved_document excerpt, source, retrieved_at, brand scope and sha256 of the excerpt",
    "coverage_requirements": {
      "metadata_only": "video_description",
      "transcript": "transcript with language, origin and start/end timecodes",
      "audiovisual": "audiovisual_analysis with reader, audio/visual modes, timecodes and receipt",
      "video_body": [
        "transcript",
        "audiovisual"
      ]
    },
    "search_candidates": "Host searches and reads original discovery evidence, then calls brand_sources_add; candidate still needs user confirmation",
    "review_evidence_digest": "sha256 of the approved full evidence JSON with recursively sorted object keys; task evidence must match the approved digest",
    "policy_sha256": "0d459af1d6903ed822d51764268ae42d85ce5c452b03093b7d84f4b42fe29a69",
    "field_requirements": []
  },
  "schema_version": 1,
  "method_sha256": "843e6ebcdfbbb5386b155cb00c9fc752272ab9dd7b50ceb6ad363062949da6bf",
  "method_path": "supplements/article-to-social-posts/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```
