---
name: traffic-definition-checks
description: "Traffic definition checks. Covers: organic and Paid Traffic Definition Check; new and Returning Customer Traffic Comparison; cross-Platform Impression Definition Check. Use when the task needs any of these methods. Apply this method to the specified inputs and verify the deliverable."
---

# TRAFFIC-DEFINITION-CHECKS | Traffic definition checks

Note: this skill merges 3 upstream thinkwithblack skills (`mk-430`, `mk-431`, `mk-440`) into one skill. The merged methods, output fields, verification cases and source references of every member are kept below, grouped by facet. The upstream pack files (`en/skills/mk-430`, `en/skills/mk-431`, `en/skills/mk-440`) are not bundled with this skill, so do not upload them — there is no pack file to upload. This file is self-contained. The pack's machine-checkable parts — the checker script and one context contract per facet — are inlined at the end of this file: the checker script once, then one `context-contract.json` block per facet, each headed with its facet id. To run the check for a facet, save that facet's contract block as `context-contract.json` and that facet's Method block (below) as the method file.

## Purpose

This skill delivers:

- **MK-430 — Organic and Paid Traffic Definition Check:** Classification evidence and items that cannot be determined directly
- **MK-431 — New and Returning Customer Traffic Comparison:** Comparisons with consistent periods and new / returning customer definitions
- **MK-440 — Cross-Platform Impression Definition Check:** Impressions that can be summed without treating them as unique reach

Adding impressions across platforms does not yield deduplicated reach; conversions with different attribution windows cannot be added as actual sitewide orders

## Required inputs



Provide: GA4, GSC, advertising, and sales exports, metric definitions, and costs

## Method

### MK-430 — Organic and Paid Traffic Definition Check

1. In the GA4 new-user report, first use source / medium to distinguish direct, referral, cpc, organic, and manual UTM
2. Split both new-customer and returning-customer traffic into organic and paid; the course materials give common examples that brands may adapt to actual needs
3. Direct does not necessarily mean a typed URL; traffic from apps, email software, SMS, or other sources that cannot be tracked correctly may also fall into direct, so retain this limitation in interpretation

### MK-431 — New and Returning Customer Traffic Comparison

1. Compare new- and returning-customer traffic separately; do not blend their conversion rates, average order values, and acquisition costs into one overall average
2. New-customer sources may include organic / referral / cpc / manual UTM; returning customers often include direct, email, LINE, SMS, and other return-visit sources
3. Base source classification on actual UTM and GA data; the course materials give typical illustrative settings, rather than a single mandatory standard

### MK-440 — Cross-Platform Impression Definition Check

1. The course materials' total-impressions formula is Impressions(GSC)+Impressions(FAD)+Google Ads impressions
2. Before summing, confirm consistent periods and definitions across the three sources; clearly label this as summed cross-platform impressions, rather than deduplicated people reached
3. If any source is missing, report partial impressions only, rather than complete total impressions

## Calculations and interpretation



Verify data sources, dates, currencies, denominators, and attribution; sums across platforms do not equal unique reach or incremental impact

## Required output fields

### MK-430 — Organic and Paid Traffic Definition Check

| Order | Field | How to fill it in |
|---:|---|---|
| 1 | Subject / location | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 2 | Conditions for use | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 3 | Actual evidence | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 4 | Check status | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 5 | Differences / possible causes | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 6 | Next task | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 7 | Limitations | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |

### MK-431 — New and Returning Customer Traffic Comparison

| Order | Field | How to fill it in |
|---:|---|---|
| 1 | Comparison item | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 2 | Subject / version A | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 3 | Subject / version B | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 4 | Definition / basis | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 5 | Comparability | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 6 | Difference | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 7 | Source | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 8 | Limitations | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |

### MK-440 — Cross-Platform Impression Definition Check

| Order | Field | How to fill it in |
|---:|---|---|
| 1 | Subject / location | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 2 | Conditions for use | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 3 | Actual evidence | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 4 | Check status | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 5 | Differences / possible causes | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 6 | Next task | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |
| 7 | Limitations | Original evidence, intermediate method results, or an explicit unknown; do not fabricate |

## Verification cases

### MK-430 — Organic and Paid Traffic Definition Check

**MK-430-C05｜Data meets the existing conditions**

Expected: Report that it is usable or should be maintained; do not invent a need for changes

**MK-430-C06｜Tool returns an error**

Expected: Report that the data was not obtained; do not classify it as a business anomaly

### MK-431 — New and Returning Customer Traffic Comparison

**MK-431-C05｜Comparison periods differ in length or definition**

Expected: Do not directly compare totals; first list what is not comparable and what can safely be compared

### MK-440 — Cross-Platform Impression Definition Check

**MK-440-C05｜Data meets the existing conditions**

Expected: Report that it is usable or should be maintained; do not invent a need for changes

**MK-440-C06｜Tool returns an error**

Expected: Report that the data was not obtained; do not classify it as a business anomaly

## Method sources

### MK-430 — Organic and Paid Traffic Definition Check

Original file: 營業額提升主要關鍵（三）從數據來提升 ROI 的策略

Source locator: reports

Source basis: extracted from course materials

Original URL: https://docs.google.com/presentation/d/1lwpCxF1cMgaK7Gnvngw8NzytDLYD8MK-p91g8dwSytU/edit

English translation of source excerpt retained in the master sheet:

> What reports are produced

### MK-431 — New and Returning Customer Traffic Comparison

Original file: 營業額提升主要關鍵（三）從數據來提升 ROI 的策略

Source locator: reports

Source basis: extracted from course materials

Original URL: https://docs.google.com/presentation/d/1lwpCxF1cMgaK7Gnvngw8NzytDLYD8MK-p91g8dwSytU/edit

English translation of source excerpt retained in the master sheet:

> What reports are produced

### MK-440 — Cross-Platform Impression Definition Check

Original file: LookerStudio教學

Source locator: total impressions

Source basis: extracted from course materials

Original URL: https://docs.google.com/presentation/d/15dCCATrfSb0jHMhvfvp-15aQ5CvYW9xafHYPGm_pm3o/edit

English translation of source excerpt retained in the master sheet:

> What if the three costs and total-impression figures cannot be produced?

## check-context.py (inlined — save as check-context.py to run)

This merged skill carries one context contract per facet (3 blocks below, one for each of `mk-430`, `mk-431`, `mk-440`). Save the fenced block below as `check-context.py` and the contract block of the facet you are running as `context-contract.json`, then run `python3 check-context.py --contract context-contract.json --method <facet-method.md> --snapshot context-snapshot.json`, where the snapshot is a JSON file with `input`, `context`, and optionally `task` (see the contract's stages). The method file for a facet is that facet's Method block in this file — from its `### MK-XXX — Title` line in the Method section through the last line of its Method body (including the trailing newline). Version check to know before you run it: the checker refuses a `--method` file whose SHA-256 differs from `method_sha256` in the facet's contract. `source_sha256` in each contract is the hash of the upstream source file, kept as provenance.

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

## context-contract.json — MK-430 Organic and Paid Traffic Definition Check (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "TRAFFIC-DEFINITION-CHECKS",
  "source_sha256": "3d276102c4be37c7e504ad36409fbdcfc2649804aebb10cb9a5d2c634b5ba7bc",
  "role": "consumer",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "整理已取得的來源與確切缺項，依原方法接續"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.input.d7409e050a149015",
            "label": "GA4",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "task.input.7de7864c9c04f261",
            "label": "GSC",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "task.input.20ebf0d479fdfa63",
            "label": "廣告與成交匯出資料",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "any": [
              {
                "field": "data_source.metric_definition",
                "label": "指標定義",
                "location": "context",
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
                "scope": [
                  "brand_key"
                ],
                "min_count": 1,
                "source_line": 48,
                "missing_action": "collect_website_or_source",
                "preparation": "INF-00-06",
                "condition": null,
                "kind": "data_source",
                "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
              },
              {
                "field": "task.input.c7970db1042affbc",
                "label": "指標定義",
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
                "condition": null,
                "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
              }
            ],
            "condition": null
          },
          {
            "field": "task.input.639de58eb608d490",
            "label": "成本",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "number"
            ],
            "scope": [
              "brand_key",
              "currency",
              "period_end",
              "period_start"
            ],
            "min_count": 1,
            "source_line": 48,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "quantity": "amount",
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "自然付費流量口徑檢查的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.d7409e050a149015",
            "label": "GA4",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "task.input.7de7864c9c04f261",
            "label": "GSC",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "task.input.20ebf0d479fdfa63",
            "label": "廣告與成交匯出資料",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "data_source.metric_definition",
            "label": "指標定義",
            "location": "context",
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
            "scope": [
              "brand_key"
            ],
            "min_count": 1,
            "source_line": 48,
            "missing_action": "collect_website_or_source",
            "preparation": "INF-00-06",
            "condition": null,
            "kind": "data_source",
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "task.input.c7970db1042affbc",
            "label": "指標定義",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "task.input.639de58eb608d490",
            "label": "成本",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "number"
            ],
            "scope": [
              "brand_key",
              "currency",
              "period_end",
              "period_start"
            ],
            "min_count": 1,
            "source_line": 48,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "quantity": "amount",
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [
      "data_source.metric_definition"
    ],
    "dependents": "以已使用 datum ID 與 digest 對應正在進行的任務及衍生資料"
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
  "method_sha256": "af9a5ac19ef510608787fc3958d9a43aa8dae01fc234b6a0041841f3a8a4e81b",
  "method_path": "skills/traffic-definition-checks/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-431 New and Returning Customer Traffic Comparison (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "TRAFFIC-DEFINITION-CHECKS",
  "source_sha256": "e7566b358d5e63a1997b69b566cb620aa2be0af290f2ff30e97531e3979de032",
  "role": "consumer",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "整理已取得的來源與確切缺項，依原方法接續"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.input.d7409e050a149015",
            "label": "GA4",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "task.input.7de7864c9c04f261",
            "label": "GSC",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "task.input.20ebf0d479fdfa63",
            "label": "廣告與成交匯出資料",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "any": [
              {
                "field": "data_source.metric_definition",
                "label": "指標定義",
                "location": "context",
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
                "scope": [
                  "brand_key"
                ],
                "min_count": 1,
                "source_line": 48,
                "missing_action": "collect_website_or_source",
                "preparation": "INF-00-06",
                "condition": null,
                "kind": "data_source",
                "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
              },
              {
                "field": "task.input.c7970db1042affbc",
                "label": "指標定義",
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
                "condition": null,
                "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
              }
            ],
            "condition": null
          },
          {
            "field": "task.input.639de58eb608d490",
            "label": "成本",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "number"
            ],
            "scope": [
              "brand_key",
              "currency",
              "period_end",
              "period_start"
            ],
            "min_count": 1,
            "source_line": 48,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "quantity": "amount",
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "新舊客流量比較的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.d7409e050a149015",
            "label": "GA4",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "task.input.7de7864c9c04f261",
            "label": "GSC",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "task.input.20ebf0d479fdfa63",
            "label": "廣告與成交匯出資料",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "data_source.metric_definition",
            "label": "指標定義",
            "location": "context",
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
            "scope": [
              "brand_key"
            ],
            "min_count": 1,
            "source_line": 48,
            "missing_action": "collect_website_or_source",
            "preparation": "INF-00-06",
            "condition": null,
            "kind": "data_source",
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "task.input.c7970db1042affbc",
            "label": "指標定義",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "task.input.639de58eb608d490",
            "label": "成本",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "number"
            ],
            "scope": [
              "brand_key",
              "currency",
              "period_end",
              "period_start"
            ],
            "min_count": 1,
            "source_line": 48,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "quantity": "amount",
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [
      "data_source.metric_definition"
    ],
    "dependents": "以已使用 datum ID 與 digest 對應正在進行的任務及衍生資料"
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
  "method_sha256": "d674ca6d5af08ebadacb35f6b069c3a820701daa52231075c4bc2fc50d8cf465",
  "method_path": "skills/traffic-definition-checks/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-440 Cross-Platform Impression Definition Check (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "TRAFFIC-DEFINITION-CHECKS",
  "source_sha256": "953afa697ae8a2973a97cb67a8e6e52284fc3f56880fde754f55461aa4778441",
  "role": "conditional",
  "stages": {
    "prepare": {
      "requires": {
        "all": []
      },
      "delivery": false,
      "allowed_output": "整理已取得的來源與確切缺項，依原方法接續"
    },
    "execute": {
      "requires": {
        "all": [
          {
            "field": "task.input.d7409e050a149015",
            "label": "GA4",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "task.input.7de7864c9c04f261",
            "label": "GSC",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "task.input.20ebf0d479fdfa63",
            "label": "廣告與成交匯出資料",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "any": [
              {
                "field": "data_source.metric_definition",
                "label": "指標定義",
                "location": "context",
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
                "scope": [
                  "brand_key"
                ],
                "min_count": 1,
                "source_line": 48,
                "missing_action": "collect_website_or_source",
                "preparation": "INF-00-06",
                "condition": null,
                "kind": "data_source",
                "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
              },
              {
                "field": "task.input.c7970db1042affbc",
                "label": "指標定義",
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
                "condition": null,
                "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
              }
            ],
            "condition": null
          },
          {
            "field": "task.input.639de58eb608d490",
            "label": "成本",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "number"
            ],
            "scope": [
              "brand_key",
              "currency",
              "period_end",
              "period_start"
            ],
            "min_count": 1,
            "source_line": 48,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "quantity": "amount",
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "跨平台曝光口徑檢查的原方法交付"
    },
    "teach": {
      "requires": {
        "all": []
      },
      "delivery": true,
      "allowed_output": "方法說明及明示假設示例"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.d7409e050a149015",
            "label": "GA4",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "task.input.7de7864c9c04f261",
            "label": "GSC",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "task.input.20ebf0d479fdfa63",
            "label": "廣告與成交匯出資料",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "data_source.metric_definition",
            "label": "指標定義",
            "location": "context",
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
            "scope": [
              "brand_key"
            ],
            "min_count": 1,
            "source_line": 48,
            "missing_action": "collect_website_or_source",
            "preparation": "INF-00-06",
            "condition": null,
            "kind": "data_source",
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "task.input.c7970db1042affbc",
            "label": "指標定義",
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
            "condition": null,
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          },
          {
            "field": "task.input.639de58eb608d490",
            "label": "成本",
            "location": "task",
            "states": [
              "source_stated",
              "user_confirmed",
              "data_supported"
            ],
            "value_types": [
              "number"
            ],
            "scope": [
              "brand_key",
              "currency",
              "period_end",
              "period_start"
            ],
            "min_count": 1,
            "source_line": 48,
            "missing_action": "collect_authorized_source",
            "preparation": null,
            "condition": null,
            "quantity": "amount",
            "source_excerpt": "請提供：GA4、GSC、廣告與成交匯出資料、指標定義及成本"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [
      "data_source.metric_definition"
    ],
    "dependents": "以已使用 datum ID 與 digest 對應正在進行的任務及衍生資料"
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
  "method_sha256": "f4a5da1abc4f108ddb8492dae03a9f8b5ada536ccd2101627664ba2c8b3a6f3c",
  "method_path": "skills/traffic-definition-checks/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```
