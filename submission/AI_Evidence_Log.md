# AI Evidence Log — Urban Company

**Product Management Graduation Project | Personal Care Hub**

This document explains how AI supported customer discovery, how its outputs were evaluated, what errors were observed and how those lessons shaped the functional prototype.

[Discovery Engine](https://uc-insight-engine.streamlit.app/) · [Personal Care Hub](https://uc-mvp-foundation.onrender.com/) · [Product Requirements Document](./Product_Requirements_Document.md)

## 1. Executive summary

| Evidence | Result | What it establishes |
|---|---:|---|
| Master research inventory | 48,249 records | Breadth of collected evidence |
| Semantic review analysis | 39,280 review rows | Recurring exploratory themes |
| Human-labelled evaluation | 20 records | Bounded assessment of AI interpretation |
| Primary customer interviews | 11 participants | Qualitative validation of the customer problem |
| Earlier MVP live Groq execution | 18/19 successful attempts | Bounded tool execution across development checkpoints |

**Product decision:** Prioritise service decision confidence and continuity for returning customers managing household appliance servicing and repair. Personal Care Hub combines a Personal Home Centre with an AI Service Advisor.

**Evidence boundary:** Research observations, model evaluation, successful provider calls, customer usability and production retention are different types of evidence. None establishes measured retention uplift.

## 2. AI-assisted customer discovery

### Research coverage

| Activity | Actual coverage | Purpose |
|---|---:|---|
| Master inventory | 48,249 records | 48,243 feedback/market records and six official company documents |
| Historical exploratory coding | 1,000 feedback records | 40 open-coded examples and 960 AI-assisted contextual coding decisions |
| Deterministic keyword scan | 46 records | Inspect explicit language cues |
| Local MiniLM embedding analysis | 39,280 Google Play review rows | Group semantically similar feedback; 81.4% of the master inventory |
| Normalised texts | 28,970 distinct forms | Reduce repeated text forms before grouping |
| Exploratory clusters | 32 | Identify recurring patterns |
| Supplementary qualitative research | 76 researcher-authored summaries | Develop six exploratory discovery signals |

Analysis volumes overlap and must not be added. Records and normalised text forms are not unique customers. The entire master inventory was not semantically analysed.

### Research workflow

Prepare permitted evidence → Group similar text → AI-assisted interpretation and evidence extraction → Deterministic checks → Human review → Opportunity comparison → Customer interviews.

Eligibility checks and quotation-offset checks help prevent unsupported evidence release. Positive experiences and competing operational explanations were retained.

### Selected review patterns

| Exploratory cluster | Review rows | Share of analysed rows |
|---|---:|---:|
| Non-fulfilment and recovery | 1,411 | 3.6% |
| Cancellations and rescheduling | 1,299 | 3.3% |
| Appliance quality | 1,095 | 2.8% |
| Repair and warranty follow-up | 942 | 2.4% |
| Purifier after-care | 581 | 1.5% |

Denominator: 39,280 analysed Google Play review rows. Cluster membership indicates exploratory text similarity, not verified booking events, unique customers, causes of churn or validated problem prevalence. Public feedback is self-selected and may underrepresent silent non-returners.

**Product implication:** Use these signals to guide interviews and investigate service selection, recovery and previous-service information rather than assuming every reported problem causes customers to leave.

## 3. How research AI was evaluated

### Human-labelled reference dataset

A frozen, restricted 20-record reference was used to assess thematic interpretation and factual customer outcomes. Precision measures how many predicted labels were correct; recall measures how many reference labels were recovered; F1 combines the two. Exact agreement is a stricter measure requiring the complete predicted label set to match the reference.

| Evaluation measure | Themes | Factual outcomes |
|---|---:|---:|
| Correct strict label mappings | 70 | 55 |
| Extra predicted mappings | 11 | 17 |
| Missed reference mappings | 10 | 17 |
| Precision | 86.42% | 76.39% |
| Recall | 87.50% | 76.39% |
| F1 | 86.96% | 76.39% |
| Exact record-level agreement | 10/20 | 8/20 |

Only **6/20 records** matched both label sets and passed automated quality checks. This shows why a strong aggregate score must not be confused with consistently correct complete interpretations.

### Evidence integrity and release decisions

| Check | Result |
|---|---:|
| Thematic quotation/offset integrity | 109/109 |
| Behavioural quotation/offset integrity | 60/60 |
| Deterministic gate enforcement | 20/20 |
| Corrected blind routing: lane | 2/20 |
| Corrected blind routing: release action | 7/20 |
| Corrected blind routing: both | 2/20 |

The blind routing assessment also found that 9/14 non-substantive or held records were proposed for substantive release, and 3/5 restricted records were incorrectly promoted. A scorer-normalisation correction rescored the original locked predictions; lossless decoding preserved the trusted record identities.

**What we learned:** Mechanical compliance does not guarantee semantic accuracy. Human semantic review was not completed, and the revised prompt was not independently evaluated. The small restricted reference is not representative of the full review collection.

## 4. AI errors and corrections

| Observed issue | Why it matters | Correction or learning |
|---|---|---|
| Referral seeking interpreted as no booking | Invents a customer outcome | Retain uncertainty about whether a booking occurred. |
| Preference for a local electrician interpreted as category non-use | Confuses provider preference with actual behaviour | Separate preference, intention and observed action. |
| Vague negative salon experience attributed to workmanship | Invents a root cause | Record dissatisfaction without assigning an unsupported cause. |
| Output bound to the wrong record | Risks attributing evidence to the wrong customer | Reject mismatched identity; structural retry alone is insufficient. |
| Gemini missed an explicit neighbour referral | Omits a meaningful behaviour signal | Review evidence completeness, not just valid output structure. |
| “Why did customers not choose UC?” returned positive preference reasons | Answers the opposite question | Treat negation and retrieval relevance as essential research-answer checks. |

The first three examples are synthetic evaluation examples. Guided retesting was not blind evaluation. The wrong-record retry passed structural checks but its interpretation remained disputed. Timing, causation and repair-economics disagreements were not resolved by human adjudication.

## 5. Live AI evidence — Discovery Engine

**Provider:** Google Gemini.

| Observed synthetic execution | Result |
|---|---|
| HTTP response | 200 |
| Approximate latency | 7.05 seconds |
| Findings produced | Two thematic and two behavioural findings |
| Structural validation | Passed |
| Semantic limitation | Explicit neighbour referral missed |
| Earlier attempt | Failed |

This reported live execution establishes a bounded inference example, not general research accuracy. A successful provider call does not establish that the resulting interpretation is complete or correct.

## 6. Primary research and product selection

| Interview finding | Reported count |
|---|---:|
| Experienced another service need | 11/11 |
| Chose alternative providers | 7/11 |
| Had considered Urban Company among alternative users | 6/7 |
| Chose Urban Company | 4/11 |
| Appliance-related subsequent need | 6/11 |
| Service-selection difficulty | 4/11 |
| Previous service-information difficulty | 4/11 |
| Professional familiarity influenced choice | 5/11 |
| Explicit interest in reminders | 1/11 |

The sample contained four Repeat and seven Lapsed recruitment labels. Counts overlap and are self-reported; these labels are not transaction-verified retention cohorts.

**What changed:** The research shifted the solution emphasis away from proactive reminders as a primary retention mechanism. The selected opportunity is helping existing Urban Company customers make confident service decisions and use relevant previous information.

## 7. Live AI evidence — Personal Care Hub

### Earlier bounded-tool architecture

**Provider:** Groq · **Model:** openai/gpt-oss-20b.

Earlier live tests used locally extracted intent signals, constrained model tool selection and deterministic catalogue/history/warranty responses. Most service-family cases had only one permitted tool.

| Evaluation | Live result | Scope |
|---|---:|---|
| Service-family evaluation A | 6/6 | Representative service recommendations |
| Continuity evaluation B | 6/6 | History, warranty, clarification and service discovery |
| Targeted discovery corrections | 6/7 attempts | Six distinct cases eventually passed; one HTTP 503 before successful retry |
| **Cumulative live attempts** | **18/19** | Across multiple application checkpoints |
| Separate deterministic safety bypass | 1/1 | No model call; excluded from live count |

Reported successful-turn tokens: 4,793. Mean successful browser-to-API latency: 406.11 ms. These are not production latency figures. The original HTTP 503 remains an execution failure with unconfirmed cause and unknown token use.

An earlier separate four-turn continuity run returned four successful results after schema tightening. A preceding invalid follow-up had been rejected with HTTP 502 without unvalidated tool execution. This separate run is not included in the 18/19 total.

### Representative observed earlier cases

| Fictional request | Validated action | Observed outcome |
|---|---|---|
| Washing machine noise returned after repair | Check warranty conditions | Ask which component is implicated |
| Bearing | Check warranty conditions | Possible coverage based on a matching illustrative record; provider approval unconfirmed |
| Install a new water purifier | Get service options | Demonstration installation enquiry; no washer history |
| Washing machine service history | Get service history | Two selected washer visits |
| AC has sparks and smoke | Deterministic safety bypass | Safety guidance; no Groq call |

These observed cases are bounded synthetic execution evidence. They do not establish general language understanding, customer usefulness, real warranty approval, actual bookings or retention impact.

## 8. Improving the AI Service Advisor

### Observed defects drove changes to the product

| Customer input or behaviour | Problem identified | Product correction |
|---|---|---|
| “Fan is dirty” / “fan needs cleaning” | Generic appliance or electrical clarification | Distinguish object from requested work; expand semantic interpretation. |
| “Bathroom is dirty” | A relevant Urban Company service was missing from the local catalogue | Add source-referenced bathroom cleaning and other common services. |
| “Bedroom is dirty” | Room-specific service missing | Add partial-home cleaning; distinguish room, object and whole-home requests. |
| Curtain-track follow-up | Conversation composer became inaccessible; session continuity failed | Keep conversation input accessible and preserve relevant follow-up context. |
| Repeated paraphrase failures | Frontend rules fixed the category before Groq could reason | Introduce independent model-based service and tool selection. |

Catalogue coverage increased from 15 representative options to **33 across six service families**. The catalogue records source references, task scope and exclusions; it remains a local snapshot rather than live availability.

### From rules-first to semantic AI

| Earlier design | Revised design |
|---|---|
| Keyword matching determines the category before model invocation. | Groq receives screened service descriptions and recent service-only context. |
| Model selects from narrowly constrained tools, often just one. | Model independently selects service, intent, work type and appropriate tool using the supplied catalogue. |
| Fixed guidance from application rules. | Validated contextual questions and limited model-written guidance combined with authoritative application facts. |

**Revised live workflow:** Screen service-only input → Groq interprets intent and selects service/tool → Validate structured output and scope → Retrieve explicitly selected relevant history → Calculate facts locally → Present appropriate next action.

Privacy and safety safeguards remain deterministic. Saved record identifiers, notes, dates, terms and preferences are not sent to Groq. The customer controls history selection; unsafe requests bypass inference. Offline guidance remains explicitly labelled.

### Evidence for the revised implementation

| Verification type | Established result |
|---|---|
| Direct offline interpreter checks | 109/109 category assertions; three additional hazard phrases emitted hazard signals |
| Isolated mocked semantic dispatch | Five assertions passed: consent, independent category selection, context, category change and returned-service rendering |
| Semantic architecture | Implemented in the merged application source; structured schema, bounded guidance, validation and explicit fallback |
| Revised live semantic performance | Not established by the historical execution evidence or mocked tests |

The direct checks are not full browser, HTTP or provider tests. The 18/19 earlier live results cannot be used as a benchmark for the newer semantic architecture. The revised design is intended to improve understanding of unseen phrasing; that incremental benefit must be evaluated separately against reviewed tasks.

## 9. Customer testing and measurement

Two customers initially found navigation confusing. After interface improvements, both were able to navigate the revised prototype. Individual task-level outcomes and a third participant result were not supplied. No unassisted task success rate has been established.

| Measurement level | Metric |
|---|---|
| Primary product success | Appropriate next-action success rate: assessed tasks with a reviewed acceptable next action ÷ all assessed tasks × 100 |
| Customer outcomes | Service-selection success, information retrieval, confidence, usefulness and reduced effort |
| AI quality | Recommendation relevance, correct tool selection, factual accuracy, relevant context, clarification and abstention |
| Guardrails | Unnecessary services, unsafe guidance, unsupported warranty claims, privacy violations and unauthorised actions |
| Business success | Eligible 90-day core-service repeat-booking rate |

**Business metric definition:** Unique eligible monthly anchor customers completing at least one later independent eligible core service within 90 days ÷ unique eligible monthly anchor customers × 100. Count each customer once. Exclude InstaHelp, cancellations, refunds and corrective/warranty visits or redos. The original assignment's first-valid-completion anchor and any-category repeat policy differ from this narrower core-only project scope.

**Validation approach:** Reviewed prototype tasks → Returning-customer testing → Controlled customer-level production experiment using mature 90-day cohorts.

No actual production baseline, incrementality or retention uplift is established.

---

*Evidence basis: accepted research inventory, semantic clustering results, frozen human-labelled benchmark, reported synthetic execution results, anonymised interview synthesis and implementation records reviewed on 13 December 2026. All customer-facing demonstration records and requests are fictional or anonymised. This is an independent educational project, not an official Urban Company application.*
