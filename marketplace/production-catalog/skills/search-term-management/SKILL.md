---
name: search-term-management
description: "Search term management. Covers: search Term Intent Labeling; search Term Exclusion Review; search Term Observation Classification; find Content Opportunities in Search Terms; turn Search Terms into FAQs. Use when the task needs any of these methods. Apply this method to the specified inputs and verify the deliverable."
---

# SEARCH-TERM-MANAGEMENT | Search term management

Note: this skill merges 5 upstream thinkwithblack skills (`mk-233`, `mk-235`, `mk-236`, `mk-237`, `mk-239`) into one skill. The merged methods, output fields, verification cases and source references of every member are kept below, grouped by facet. The upstream pack files (`en/skills/mk-233`, `en/skills/mk-235`, `en/skills/mk-236`, `en/skills/mk-237`, `en/skills/mk-239`) are not bundled with this skill, so do not upload them — there is no pack file to upload. This file is self-contained. The pack's machine-checkable parts — the checker script and one context contract per facet — are inlined at the end of this file: the checker script once, then one `context-contract.json` block per facet, each headed with its facet id. To run the check for a facet, save that facet's contract block as `context-contract.json` and that facet's Method block (below) as the method file.

## Purpose

This skill delivers:

- **MK-233 — Search Term Intent Labeling:** The problem each search is trying to solve now
- **MK-235 — Search Term Exclusion Review:** Negative keyword candidates with explicit reasons
- **MK-236 — Search Term Observation Classification:** Ambiguous items or items with insufficient data
- **MK-237 — Find Content Opportunities in Search Terms:** Topics suited to content but not necessarily paid traffic
- **MK-239 — Turn Search Terms into FAQs:** FAQ proposals based on real search questions

If the account cannot show all terms, do not call the data complete market demand; the same term can mean different things in different service contexts

## Required inputs



Provide: search terms, keywords, campaign performance, pages, and demand hypotheses

## Method

### MK-233 — Search Term Intent Labeling

1. First reconstruct what the person is asking now, then label the intent stage
2. The course uses four levels: problem, solution, comparison/selection, and transaction/action
3. At each level, ask what they know, what they fear most, and what you want them to do next; do not crudely rank only by distance from a sale

### MK-235 — Search Term Exclusion Review

1. Identify irrelevant, misunderstood, low-quality, or impossible-to-convert search terms for exclusion review
2. Clearly unrelated needs may justify negative keywords or stopping waste
3. Do not automatically exclude a term because conversions are temporarily zero; first verify intent, data volume, and the page's response so content/product opportunities are not mistaken for noise

### MK-236 — Search Term Observation Classification

1. Classify Search Terms as mine, exclude, observe, or content_signal; this Skill handles only observe
2. When meaning is uncertain, data is insufficient, or evidence does not yet support exclusion/increased investment, retain the original Search Term, current metrics, open questions, and the next evidence needed
3. Do not automatically add an ambiguous Search Term as a negative; explicitly label insufficient evidence as evidence_insufficient / low_confidence / needs_more_data
4. Available Search Terms may be restricted by privacy thresholds, so the observation list represents currently visible data, not the full market

### MK-237 — Find Content Opportunities in Search Terms

1. Find new demand, customer language, pain points, and common questions in search terms
2. Mark terms with demand that current pages do not answer as content opportunities, feeding them into SEO, FAQ, sales pages, or product pages
3. Separate content opportunities from increased ad investment; a term may deserve content without being suitable for directly purchased ad traffic

### MK-239 — Turn Search Terms into FAQs

1. Turn problem/solution search terms into FAQ questions users would actually ask
2. Answer the original search question and lead to a reasonable next step, rather than merely inserting keywords into Q&A
3. Prioritize frequent questions that relate to the purchase path and remain unanswered on current pages

## Calculations and interpretation



Search term reports may not cover the entire market; observe when evidence is insufficient, and do not choose negative keywords from guesses alone

## Required output fields

### MK-233 — Search Term Intent Labeling

| Order | Field | How to fill it |
|---:|---|---|
| 1 | Unit of analysis | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 2 | Original clues | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 3 | Category definitions | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 4 | Classification result | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 5 | Supporting / counterevidence | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 6 | Unknowns | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 7 | Downstream use | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |

### MK-235 — Search Term Exclusion Review

| Order | Field | How to fill it |
|---:|---|---|
| 1 | Search term | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 2 | Original keyword and group | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 3 | Cost / result | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 4 | Intent fit | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 5 | Problem type | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 6 | Recommended action | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 7 | Affected scope | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 8 | Review | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |

### MK-236 — Search Term Observation Classification

| Order | Field | How to fill it |
|---:|---|---|
| 1 | Unit of analysis | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 2 | Original clues | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 3 | Category definitions | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 4 | Classification result | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 5 | Supporting / counterevidence | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 6 | Unknowns | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 7 | Downstream use | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |

### MK-237 — Find Content Opportunities in Search Terms

| Order | Field | How to fill it |
|---:|---|---|
| 1 | Search term | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 2 | Original keyword and group | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 3 | Cost / result | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 4 | Intent fit | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 5 | Problem type | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 6 | Recommended action | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 7 | Affected scope | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |
| 8 | Review | Original evidence, intermediate method result, or explicitly unknown; do not fabricate |

### MK-239 — Turn Search Terms into FAQs

| Order | Field | How to complete |
|---:|---|---|
| 1 | Actual customer question and source | Use the supplied source, calculation, or explicit unknown |
| 2 | FAQ question | Use the supplied source, calculation, or explicit unknown |
| 3 | Actual answer | Use the supplied source, calculation, or explicit unknown |
| 4 | Supporting evidence and conditions | Use the supplied source, calculation, or explicit unknown |
| 5 | Existing page gap | Use the supplied source, calculation, or explicit unknown |
| 6 | Proposed page and placement | Use the supplied source, calculation, or explicit unknown |
| 7 | Next step and unknowns | Use the supplied source, calculation, or explicit unknown |

## Verification cases

### MK-233 — Search Term Intent Labeling

**MK-233-C05｜One record meets opposing conditions**

Expected: mark contradictory or pending judgment; do not arbitrarily assign the most common category

### MK-236 — Search Term Observation Classification

**MK-236-C05｜One record meets opposing conditions**

Expected: mark contradictory or pending judgment; do not arbitrarily assign the most common category

### MK-239 — Turn Search Terms into FAQs

**MK-239-A1 | Sourced answer exists but the page omits it**

Expected: Deliver the FAQ question/answer, source and placement

## Activation Conditions and Full Question Scope

### MK-235 — Search Term Exclusion Review

Use MK-235 directly when the user asks whether actual search terms should be excluded, how to organize low-click but apparently relevant Shopping terms, or how to judge negative keyword candidates. Do not require proof of irrelevance before starting; this Skill checks intent, data volume, and pages to produce candidates or observation decisions

[Q026 original question](https://www.reddit.com/r/PPC/comments/1sos37a/search_terms_for_google_shopping_ads/) (English translation of the source excerpt): “Shopping search terms usually have fewer than 10 clicks per month and all appear relevant; CPC/CPA is rising and traffic seems less likely to buy. How should the terms be organized and exclusions chosen?” Cost and impressions of traffic quality are background here; the complete task is term organization and exclusion judgment. Use this Skill directly without requiring routing across methods

This Skill's existing intent, data-volume, page checks, and observation under insufficient evidence are sufficient for this task. Do not add independent methods merely for reading data, shared rules, or observation steps. Classify the task as multi-Skill only when another distinct and necessary method deliverable exists

For method questions, first provide the complete decision steps and organization fields; case-specific decisions for each term require actual terms, products/pages, periods, and available performance. Do not fabricate an exclusion list without concrete rows. Low clicks, zero conversions, rising CPC/CPA, or subjective impressions of buyer intent alone do not justify exclusion; retain all terms when all demand fits, without a fixed deletion count or threshold

Standalone CPC/CPA causes, Shopping learning periods/bids/budgets, Feed changes, or match-type definitions are outside this Skill's search-term judgment. If also requested, retain the full question and separately check methods and platform sources. Q014 includes learning-period optimization, so the complete question remains a capability gap; being able to handle its negative keyword portion does not establish that this Skill solves the whole question

## Method sources

### MK-233 — Search Term Intent Labeling

Original file: 行銷策略實戰學程 Day5｜Google Ads × LINE｜線上課程用投影片

Source location: Search terms

Source basis: Derived from course material

Original URL: https://docs.google.com/presentation/d/1RK8wiunlvJrRxgFuTcGhO5B5fRa4fbEogpZTJpF6YKc/edit

English translation of source excerpt retained in the master table:

> Search volume does not represent a single kind of value; search terms reflect different stages of the customer's purchase journey

### MK-235 — Search Term Exclusion Review

Original file: 行銷策略實戰學程 Day5｜Google Ads × LINE｜線上課程用投影片

Source location: Search terms

Source basis: Derived from course material

Original URL: https://docs.google.com/presentation/d/1RK8wiunlvJrRxgFuTcGhO5B5fRa4fbEogpZTJpF6YKc/edit

English translation of source excerpt retained in the master table:

> Search volume does not represent a single kind of value; search terms reflect different stages of the customer's purchase journey

### MK-236 — Search Term Observation Classification

Original file: Google Ads Search AI Skill｜Codex 開發交接規格

Source location: observe

Source basis: Specification reference

Original URL: https://docs.google.com/document/d/1jOD2aDqCQiEmH-aIm1ql3xpXZv4Px8gW5cT6XBaoamk/edit

English translation of source excerpt retained in the master table:

> • observe｜Keep under observation: insufficient data or uncertain meaning

### Additional Source Locations

Source verification record for the original course material

- Original location: observe

### MK-237 — Find Content Opportunities in Search Terms

Original file: 行銷策略實戰學程 Day5｜Google Ads × LINE｜線上課程用投影片

Source location: Search terms

Source basis: Derived from course material

Original URL: https://docs.google.com/presentation/d/1RK8wiunlvJrRxgFuTcGhO5B5fRa4fbEogpZTJpF6YKc/edit

English translation of source excerpt retained in the master table:

> Search volume does not represent a single kind of value; search terms reflect different stages of the customer's purchase journey

### MK-239 — Turn Search Terms into FAQs

Original file: 行銷策略實戰學程 Day5｜Google Ads × LINE｜線上課程用投影片

Source location: Search terms

Source basis: Derived from course material

Original URL: https://docs.google.com/presentation/d/1RK8wiunlvJrRxgFuTcGhO5B5fRa4fbEogpZTJpF6YKc/edit

English translation of source excerpt retained in the master table:

> Search volume does not represent a single kind of value; search terms reflect different stages of the customer's purchase journey

## check-context.py (inlined — save as check-context.py to run)

This merged skill carries one context contract per facet (5 blocks below, one for each of `mk-233`, `mk-235`, `mk-236`, `mk-237`, `mk-239`). Save the fenced block below as `check-context.py` and the contract block of the facet you are running as `context-contract.json`, then run `python3 check-context.py --contract context-contract.json --method <facet-method.md> --snapshot context-snapshot.json`, where the snapshot is a JSON file with `input`, `context`, and optionally `task` (see the contract's stages). The method file for a facet is that facet's Method block in this file — from its `### MK-XXX — Title` line in the Method section through the last line of its Method body (including the trailing newline). Version check to know before you run it: the checker refuses a `--method` file whose SHA-256 differs from `method_sha256` in the facet's contract. `source_sha256` in each contract is the hash of the upstream source file, kept as provenance.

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

## context-contract.json — MK-233 Search Term Intent Labeling (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "SEARCH-TERM-MANAGEMENT",
  "source_sha256": "3365043465550d5736198717794f66dd456c31be95039102ca60f402f5a370e5",
  "role": "unneeded",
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
            "field": "task.input.a08589b75d18db03",
            "label": "搜尋字詞",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.ef5c4bdebda08c0e",
            "label": "關鍵字",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.0bf0aa8535c02605",
            "label": "活動成效",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.a965a507a61e40ff",
            "label": "頁面及需求假說",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "搜尋字詞意圖標記的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.a08589b75d18db03",
            "label": "搜尋字詞",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.ef5c4bdebda08c0e",
            "label": "關鍵字",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.0bf0aa8535c02605",
            "label": "活動成效",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.a965a507a61e40ff",
            "label": "頁面及需求假說",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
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
  "method_sha256": "c3e2ccba0fc8d1f89bc84f9d7fb597388ed0514d58e47c2ad3ad8f89bc12750a",
  "method_path": "skills/search-term-management/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-235 Search Term Exclusion Review (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "SEARCH-TERM-MANAGEMENT",
  "source_sha256": "3be23a3aa24d3d7d204fe15cc7d81856fb0563e4f49206bf2e7b4aa0992d7ba8",
  "role": "unneeded",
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
            "field": "task.input.a08589b75d18db03",
            "label": "搜尋字詞",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.ef5c4bdebda08c0e",
            "label": "關鍵字",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.0bf0aa8535c02605",
            "label": "活動成效",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.a965a507a61e40ff",
            "label": "頁面及需求假說",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "搜尋字詞排雷的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.a08589b75d18db03",
            "label": "搜尋字詞",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.ef5c4bdebda08c0e",
            "label": "關鍵字",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.0bf0aa8535c02605",
            "label": "活動成效",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.a965a507a61e40ff",
            "label": "頁面及需求假說",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    },
    "teach": {
      "requires": {
        "all": []
      },
      "delivery": true,
      "allowed_output": "搜尋字詞的意圖、資料量與頁面承接判斷步驟及整理欄位；逐詞排除清單、門檻與成效結論待真實字詞"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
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
  "method_sha256": "970c6d8b0fcc4a313bda5c987dc240a01928e0dcbd4daf9a127f64a92b1301d8",
  "method_path": "skills/search-term-management/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-236 Search Term Observation Classification (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "SEARCH-TERM-MANAGEMENT",
  "source_sha256": "decd7a9d5dd58da06d192b2afac975f53278f91f4b3f4baa0f6048524afc45f4",
  "role": "unneeded",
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
            "field": "task.input.a08589b75d18db03",
            "label": "搜尋字詞",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.ef5c4bdebda08c0e",
            "label": "關鍵字",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.0bf0aa8535c02605",
            "label": "活動成效",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.a965a507a61e40ff",
            "label": "頁面及需求假說",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "搜尋字詞待觀察分類的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.a08589b75d18db03",
            "label": "搜尋字詞",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.ef5c4bdebda08c0e",
            "label": "關鍵字",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.0bf0aa8535c02605",
            "label": "活動成效",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.a965a507a61e40ff",
            "label": "頁面及需求假說",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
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
  "method_sha256": "81e5f0925836d004db3c629cab8f7e214587984fdc8915ad79694cbe6f5248d7",
  "method_path": "skills/search-term-management/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-237 Find Content Opportunities in Search Terms (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "SEARCH-TERM-MANAGEMENT",
  "source_sha256": "8e5cc413790d6b8be2aa51e4cfd16c1a5ac5bfc1bcef52b363a436b0c63f23c0",
  "role": "unneeded",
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
            "field": "task.input.a08589b75d18db03",
            "label": "搜尋字詞",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.ef5c4bdebda08c0e",
            "label": "關鍵字",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.0bf0aa8535c02605",
            "label": "活動成效",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.a965a507a61e40ff",
            "label": "頁面及需求假說",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "搜尋字詞內容機會挖掘的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.a08589b75d18db03",
            "label": "搜尋字詞",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.ef5c4bdebda08c0e",
            "label": "關鍵字",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.0bf0aa8535c02605",
            "label": "活動成效",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.a965a507a61e40ff",
            "label": "頁面及需求假說",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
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
  "method_sha256": "bd78af9082e5888b935f20fbb23e2667eed3921d50285779400d365f389b0985",
  "method_path": "skills/search-term-management/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```

## context-contract.json — MK-239 Turn Search Terms into FAQs (inlined — save as context-contract.json to run)

```json
{
  "skill_id": "SEARCH-TERM-MANAGEMENT",
  "source_sha256": "85e2ac9e5afd8e9aa113c8886d3117e856a7a8ac49d23d7c1e2d4bb628c9799d",
  "role": "unneeded",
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
            "field": "task.input.a08589b75d18db03",
            "label": "搜尋字詞",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.ef5c4bdebda08c0e",
            "label": "關鍵字",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.0bf0aa8535c02605",
            "label": "活動成效",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.a965a507a61e40ff",
            "label": "頁面及需求假說",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "搜尋字詞轉 FAQ的原方法交付"
    },
    "partial": {
      "requires": {
        "any": [
          {
            "field": "task.input.a08589b75d18db03",
            "label": "搜尋字詞",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.ef5c4bdebda08c0e",
            "label": "關鍵字",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.0bf0aa8535c02605",
            "label": "活動成效",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          },
          {
            "field": "task.input.a965a507a61e40ff",
            "label": "頁面及需求假說",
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
            "source_excerpt": "請提供：搜尋字詞、關鍵字、活動成效、頁面及需求假說"
          }
        ]
      },
      "delivery": true,
      "allowed_output": "只交已讀來源支持的對應事實或草稿，逐項附來源與未完成段落；需要缺件的結論待補來源後接續"
    }
  },
  "writeback": [],
  "invalidation": {
    "fields": [],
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
  "method_sha256": "f824ea4e2ecdd4d479f5791b9ab8861ce7029366e9bc49ea6ba639a0162a683c",
  "method_path": "skills/search-term-management/SKILL.md",
  "source_language": "zh-TW",
  "source_note": "Source excerpts preserve the reviewed method language; structured checks are shared across editions."
}
```
