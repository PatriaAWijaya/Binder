---
name: price-sensitivity
description: "Van Westendorp price sensitivity. Covers: price-perception distribution analysis; interpreting the acceptable price range; interpreting optimal-price intersections. Use when the task needs any of these methods. Apply this method to the specified inputs and verify the deliverable."
---

# PRICE-SENSITIVITY | Van Westendorp price sensitivity

Note: this skill merges 3 upstream thinkwithblack skills (`mk-048`, `mk-049`, `mk-050`) into one skill. The merged methods, output fields, verification cases and source references of every member are kept below, grouped by facet. The upstream pack files (`en/skills/mk-048`, `en/skills/mk-049`, `en/skills/mk-050`) are not bundled with this skill, so do not upload them — there is no pack file to upload. This file is self-contained. The pack's machine-checkable parts — the context contract and its checker script — are inlined once at the end of this file; save each fenced block to its filename to run the check. The contract's stages and field requirements are the ones shared across the 3 merged skills.

## Purpose

This skill delivers:

- **MK-048 — Price-perception distribution analysis:** A calculation table for four cumulative-proportion curves
- **MK-049 — Interpreting the acceptable price range:** Explanation of intersections, the reasonable price range, and their limitations
- **MK-050 — Interpreting optimal-price intersections:** Price-intersection calculations and interpretation

Curve intersections, cost floors, and launch decisions are distinct tasks; a price intersection does not guarantee maximum profit

## Required inputs



Provide the target group, four original answers, product/quantity and currency, sampling and cleaning rules. For existing curves, include the price grid, cumulative direction, and denominator. Explain the method with explicit assumptions when appropriate; costs are needed only for business-feasibility assessment

## Method

### MK-048 — Price-perception distribution analysis

1. Organize the responses to each of the four questions into a price distribution/line: too cheap, somewhat expensive, good value, and too expensive
2. Compare all four lines on the same price axis to prepare for interpreting PMC, PME, OPP, and IPP
3. Do not replace intersections with averages first; PSM centers on the intersections of different price-perception curves

### MK-049 — Interpreting the acceptable price range

1. PMC, the minimum reasonable price, is the intersection of "too cheap" and "somewhat expensive"; prices below it may raise quality concerns
2. PME, the maximum reasonable price, is the intersection of "good value" and "too expensive"; prices above it may exceed the target group's perceived value
3. Treat PMC–PME as the reasonable price range, then assess it alongside costs and the contribution margin ratio rather than relying only on the survey

### MK-050 — Interpreting optimal-price intersections

1. OPP is the intersection of "too cheap" and "too expensive", called the optimal price point in the course material
2. IPP is the intersection of "good value" and "somewhat expensive", called the indifference price point in the course material
3. Keep all four intersections—PMC, PME, OPP, and IPP—in pricing decisions; do not treat OPP as the only viable selling price

## Calculations and interpretation



At a common price p, use the same N responses with all four answers valid: the too-cheap proportion is the count with too-cheap threshold >= p divided by N; bargain/cheap uses the same direction. The somewhat-expensive proportion is the count with somewhat-expensive threshold <= p divided by N; too-expensive uses the same direction. All four curves share the price grid and denominator. Retain missing answers, inconsistent price ordering, and cleaning rules; do not discard answers to force an intersection

A discrete grid brackets a crossing interval. Report an estimated crossing only with a stated interpolation method. Report absent crossings or overlapping intervals rather than inventing a unique precise value. PMC crosses too-cheap with somewhat-expensive; PME crosses bargain/cheap with too-expensive; OPP crosses too-cheap with too-expensive; IPP crosses bargain/cheap with somewhat-expensive. These describe this sample's price perceptions; check costs and actual purchases separately

## Required output fields



| Order | Field | How to complete |
|---:|---|---|
| 1 | Price point | Use source evidence, an intermediate method result, or an explicit unknown; do not invent information |
| 2 | Valid response count | Use source evidence, an intermediate method result, or an explicit unknown; do not invent information |
| 3 | Cumulative proportion for each question | Use source evidence, an intermediate method result, or an explicit unknown; do not invent information |
| 4 | Intersection definition | Use source evidence, an intermediate method result, or an explicit unknown; do not invent information |
| 5 | Interpretable result | Use source evidence, an intermediate method result, or an explicit unknown; do not invent information |
| 6 | Excluded/unprocessed count | Use source evidence, an intermediate method result, or an explicit unknown; do not invent information |
| 7 | Limitations | Use source evidence, an intermediate method result, or an explicit unknown; do not invent information |

## Verification cases

### MK-048 — Price-perception distribution analysis

**MK-048-A1 | At a price, two of four valid respondents have too-cheap thresholds >= p**

Expected: The too-cheap proportion is 2/4 = 50%; use the same denominator and each curve's direction for the other questions

**MK-048-A2 | No crossing appears on the discrete grid**

Expected: Report the absent intersection and interpretable range; do not use an average price as a crossing

### MK-049 — Interpreting the acceptable price range

**MK-049-A1 | At a price, two of four valid respondents have too-cheap thresholds >= p**

Expected: The too-cheap proportion is 2/4 = 50%; use the same denominator and each curve's direction for the other questions

**MK-049-A2 | No crossing appears on the discrete grid**

Expected: Report the absent intersection and interpretable range; do not use an average price as a crossing

### MK-050 — Interpreting optimal-price intersections

**MK-050-A1 | At a price, two of four valid respondents have too-cheap thresholds >= p**

Expected: The too-cheap proportion is 2/4 = 50%; use the same denominator and each curve's direction for the other questions

**MK-050-A2 | No crossing appears on the discrete grid**

Expected: Report the absent intersection and interpretable range; do not use an average price as a crossing

## Method sources



Source file: 營業額提升主要關鍵（一）縱深橫寬產品/產品線企劃策略

Location: PSM

Source basis: extracted from course materials

Source URL: https://docs.google.com/presentation/d/1lIddPByRFVZeT-TR3CSaL_lEKkpJRloL6JQBLg1fO50/edit

English translation of source excerpt:

> Van Westendorp's PSM (Price Sensitivity Measurement) fundamentally asks about the target consumer's acceptance of a price. It asks not only whether a price is expensive or cheap, but also which price is "too cheap"

## check-context.py (inlined — save as check-context.py to run)

Save the fenced block below as `check-context.py` and the `context-contract.json` block further below as `context-contract.json`, then run `python3 check-context.py --contract context-contract.json --method SKILL.md --snapshot context-snapshot.json`, where the snapshot is a JSON file with `input`, `context`, and optionally `task` (see the contract's stages). Version check to know before you run it: the checker refuses a `--method` file whose SHA-256 differs from `method_sha256` in the contract. That hash is the SHA-256 of the merged method text of this file — everything before the blank line that precedes the `## check-context.py` section below. In practice: split this file at the line starting `## check-context.py`, take the part before it, and drop its final blank line; that is the method file. Confirm its SHA-256 equals the contract's `method_sha256` before running. The contract merges the 3 upstream skills `mk-048`, `mk-049`, `mk-050`; its stages and field requirements are the ones shared across those skills. Note: the contract's `source_excerpt` and `source_line` values are provenance pointers into the first facet's original file; line numbers shifted when the facets were merged into this file.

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
  "skill_id": "PRICE-SENSITIVITY",
  "source_sha256": "49070f55d9a12d43c6336d0eb40ebd62a6e23ea52b77b546f48ee222d495b71b",
  "role": "unneeded",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "MK-048: 整理已取得資料及原方法的確切缺項 | MK-049: 整理已取得資料及原方法的確切缺項 | MK-050: 整理已取得資料及原方法的確切缺項"
    },
    "teach": {
      "requires": {
        "all": []
      },
      "delivery": true,
      "allowed_output": "MK-048: 方法、公式及明示假設示例 | MK-049: 方法、公式及明示假設示例 | MK-050: 方法、公式及明示假設示例"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.psm_audience",
            "label": "目標對象與抽樣來源",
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
            "source_line": 48,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "source_excerpt": "請提供目標對象、四題原始回答、商品／份量與幣別、收樣及清理規則；已有曲線時附價格格點、累積方向與分母。解釋方法可用明示假設，成本只在判斷商業可行性時需要"
          },
          {
            "field": "task.psm_product_currency",
            "label": "商品、份量與幣別",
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
            "source_line": 48,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "source_excerpt": "請提供目標對象、四題原始回答、商品／份量與幣別、收樣及清理規則；已有曲線時附價格格點、累積方向與分母。解釋方法可用明示假設，成本只在判斷商業可行性時需要"
          },
          {
            "field": "task.psm_cleaning",
            "label": "收樣與清理規則",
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
            "source_line": 48,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "source_excerpt": "請提供目標對象、四題原始回答、商品／份量與幣別、收樣及清理規則；已有曲線時附價格格點、累積方向與分母。解釋方法可用明示假設，成本只在判斷商業可行性時需要"
          },
          {
            "any": [
              {
                "field": "task.psm_answers",
                "label": "四題原始回答",
                "location": "task",
                "states": [
                  "data_supported"
                ],
                "value_types": [
                  "text",
                  "texts",
                  "references"
                ],
                "scope": [],
                "min_count": 1,
                "source_line": 48,
                "missing_action": "collect_authorized_source",
                "preparation": null,
                "source_excerpt": "請提供目標對象、四題原始回答、商品／份量與幣別、收樣及清理規則；已有曲線時附價格格點、累積方向與分母。解釋方法可用明示假設，成本只在判斷商業可行性時需要"
              },
              {
                "all": [
                  {
                    "field": "task.psm_curves",
                    "label": "已整理四條曲線",
                    "location": "task",
                    "states": [
                      "data_supported"
                    ],
                    "value_types": [
                      "text",
                      "texts",
                      "references"
                    ],
                    "scope": [],
                    "min_count": 1,
                    "source_line": 39,
                    "missing_action": "collect_authorized_source",
                    "preparation": null,
                    "source_excerpt": "這個技能交付：**四條累積比例曲線的計算表**。"
                  },
                  {
                    "field": "task.psm_curve_definition",
                    "label": "價格格點、累積方向與分母",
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
                    "source_line": 48,
                    "missing_action": "collect_authorized_source",
                    "preparation": null,
                    "source_excerpt": "請提供目標對象、四題原始回答、商品／份量與幣別、收樣及清理規則；已有曲線時附價格格點、累積方向與分母。解釋方法可用明示假設，成本只在判斷商業可行性時需要"
                  }
                ]
              }
            ]
          }
        ]
      },
      "delivery": true,
      "allowed_output": "MK-048: 曲線與價格區間或交點及樣本限制 | MK-049: 曲線與價格區間或交點及樣本限制 | MK-050: 曲線與價格區間或交點及樣本限制"
    },
    "commercial": {
      "requires": {
        "all": [
          {
            "all": [
              {
                "field": "task.psm_audience",
                "label": "目標對象與抽樣來源",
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
                "source_line": 48,
                "missing_action": "collect_authorized_source",
                "preparation": null,
                "source_excerpt": "請提供目標對象、四題原始回答、商品／份量與幣別、收樣及清理規則；已有曲線時附價格格點、累積方向與分母。解釋方法可用明示假設，成本只在判斷商業可行性時需要"
              },
              {
                "field": "task.psm_product_currency",
                "label": "商品、份量與幣別",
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
                "source_line": 48,
                "missing_action": "collect_authorized_source",
                "preparation": null,
                "source_excerpt": "請提供目標對象、四題原始回答、商品／份量與幣別、收樣及清理規則；已有曲線時附價格格點、累積方向與分母。解釋方法可用明示假設，成本只在判斷商業可行性時需要"
              },
              {
                "field": "task.psm_cleaning",
                "label": "收樣與清理規則",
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
                "source_line": 48,
                "missing_action": "collect_authorized_source",
                "preparation": null,
                "source_excerpt": "請提供目標對象、四題原始回答、商品／份量與幣別、收樣及清理規則；已有曲線時附價格格點、累積方向與分母。解釋方法可用明示假設，成本只在判斷商業可行性時需要"
              },
              {
                "any": [
                  {
                    "field": "task.psm_answers",
                    "label": "四題原始回答",
                    "location": "task",
                    "states": [
                      "data_supported"
                    ],
                    "value_types": [
                      "text",
                      "texts",
                      "references"
                    ],
                    "scope": [],
                    "min_count": 1,
                    "source_line": 48,
                    "missing_action": "collect_authorized_source",
                    "preparation": null,
                    "source_excerpt": "請提供目標對象、四題原始回答、商品／份量與幣別、收樣及清理規則；已有曲線時附價格格點、累積方向與分母。解釋方法可用明示假設，成本只在判斷商業可行性時需要"
                  },
                  {
                    "all": [
                      {
                        "field": "task.psm_curves",
                        "label": "已整理四條曲線",
                        "location": "task",
                        "states": [
                          "data_supported"
                        ],
                        "value_types": [
                          "text",
                          "texts",
                          "references"
                        ],
                        "scope": [],
                        "min_count": 1,
                        "source_line": 39,
                        "missing_action": "collect_authorized_source",
                        "preparation": null,
                        "source_excerpt": "這個技能交付：**四條累積比例曲線的計算表**。"
                      },
                      {
                        "field": "task.psm_curve_definition",
                        "label": "價格格點、累積方向與分母",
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
                        "source_line": 48,
                        "missing_action": "collect_authorized_source",
                        "preparation": null,
                        "source_excerpt": "請提供目標對象、四題原始回答、商品／份量與幣別、收樣及清理規則；已有曲線時附價格格點、累積方向與分母。解釋方法可用明示假設，成本只在判斷商業可行性時需要"
                      }
                    ]
                  }
                ]
              }
            ]
          },
          {
            "field": "task.cost_floor",
            "label": "同商品的成本與品牌可行性底線",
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
            "source_line": 48,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "source_excerpt": "請提供目標對象、四題原始回答、商品／份量與幣別、收樣及清理規則；已有曲線時附價格格點、累積方向與分母。解釋方法可用明示假設，成本只在判斷商業可行性時需要"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "MK-048: 價格結果與商業可行性分開判讀 | MK-049: 價格結果與商業可行性分開判讀 | MK-050: 價格結果與商業可行性分開判讀"
    },
    "calculable": {
      "requires": {
        "all": [
          {
            "field": "task.psm_product_currency",
            "label": "商品、份量與幣別",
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
            "source_line": 48,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "source_excerpt": "請提供目標對象、四題原始回答、商品／份量與幣別、收樣及清理規則；已有曲線時附價格格點、累積方向與分母。解釋方法可用明示假設，成本只在判斷商業可行性時需要"
          },
          {
            "any": [
              {
                "field": "task.psm_answers",
                "label": "四題原始回答",
                "location": "task",
                "states": [
                  "data_supported"
                ],
                "value_types": [
                  "text",
                  "texts",
                  "references"
                ],
                "scope": [],
                "min_count": 1,
                "source_line": 48,
                "missing_action": "collect_authorized_source",
                "preparation": null,
                "source_excerpt": "請提供目標對象、四題原始回答、商品／份量與幣別、收樣及清理規則；已有曲線時附價格格點、累積方向與分母。解釋方法可用明示假設，成本只在判斷商業可行性時需要"
              },
              {
                "all": [
                  {
                    "field": "task.psm_curves",
                    "label": "已整理四條曲線",
                    "location": "task",
                    "states": [
                      "data_supported"
                    ],
                    "value_types": [
                      "text",
                      "texts",
                      "references"
                    ],
                    "scope": [],
                    "min_count": 1,
                    "source_line": 39,
                    "missing_action": "collect_authorized_source",
                    "preparation": null,
                    "source_excerpt": "這個技能交付：**四條累積比例曲線的計算表**。"
                  },
                  {
                    "field": "task.psm_curve_definition",
                    "label": "價格格點、累積方向與分母",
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
                    "source_line": 48,
                    "missing_action": "collect_authorized_source",
                    "preparation": null,
                    "source_excerpt": "請提供目標對象、四題原始回答、商品／份量與幣別、收樣及清理規則；已有曲線時附價格格點、累積方向與分母。解釋方法可用明示假設，成本只在判斷商業可行性時需要"
                  }
                ]
              }
            ]
          }
        ]
      },
      "delivery": true,
      "allowed_output": "MK-048: 已提供回答或四條曲線的數學整理、交叉區間與可計算中間結果；抽樣、清理與適用範圍缺項明列，客群代表性及商業可行性待原階段資料 | MK-049: 已提供回答或四條曲線的數學整理、交叉區間與可計算中間結果；抽樣、清理與適用範圍缺項明列，客群代表性及商業可行性待原階段資料 | MK-050: 已提供回答或四條曲線的數學整理、交叉區間與可計算中間結果；抽樣、清理與適用範圍缺項明列，客群代表性及商業可行性待原階段資料"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.psm_audience",
            "label": "目標對象與抽樣來源",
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
            "source_line": 48,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "source_excerpt": "請提供目標對象、四題原始回答、商品／份量與幣別、收樣及清理規則；已有曲線時附價格格點、累積方向與分母。解釋方法可用明示假設，成本只在判斷商業可行性時需要"
          },
          {
            "field": "task.psm_product_currency",
            "label": "商品、份量與幣別",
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
            "source_line": 48,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "source_excerpt": "請提供目標對象、四題原始回答、商品／份量與幣別、收樣及清理規則；已有曲線時附價格格點、累積方向與分母。解釋方法可用明示假設，成本只在判斷商業可行性時需要"
          },
          {
            "field": "task.psm_cleaning",
            "label": "收樣與清理規則",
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
            "source_line": 48,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "source_excerpt": "請提供目標對象、四題原始回答、商品／份量與幣別、收樣及清理規則；已有曲線時附價格格點、累積方向與分母。解釋方法可用明示假設，成本只在判斷商業可行性時需要"
          },
          {
            "field": "task.psm_answers",
            "label": "四題原始回答",
            "location": "task",
            "states": [
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 48,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "source_excerpt": "請提供目標對象、四題原始回答、商品／份量與幣別、收樣及清理規則；已有曲線時附價格格點、累積方向與分母。解釋方法可用明示假設，成本只在判斷商業可行性時需要"
          },
          {
            "field": "task.psm_curves",
            "label": "已整理四條曲線",
            "location": "task",
            "states": [
              "data_supported"
            ],
            "value_types": [
              "text",
              "texts",
              "references"
            ],
            "scope": [],
            "min_count": 1,
            "source_line": 39,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "source_excerpt": "這個技能交付：**四條累積比例曲線的計算表**。"
          },
          {
            "field": "task.psm_curve_definition",
            "label": "價格格點、累積方向與分母",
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
            "source_line": 48,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "source_excerpt": "請提供目標對象、四題原始回答、商品／份量與幣別、收樣及清理規則；已有曲線時附價格格點、累積方向與分母。解釋方法可用明示假設，成本只在判斷商業可行性時需要"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "MK-048: 只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續 | MK-049: 只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續 | MK-050: 只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
    "dependents": "依實際使用資料 ID 與摘要重查"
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
  "method_sha256": "5d3f6105f204b9e99b37d4c71affcdbeecc827ce75f4d76141a84a42deeca1a3",
  "method_path": "skills/price-sensitivity/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```
